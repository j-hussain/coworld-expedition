//! Bounded, independent socket tasks. Watch channels coalesce frames if a
//! spectator stops reading. A generation belongs to exactly one authenticated seat.
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        Query, State,
    },
    http::StatusCode,
    response::{Html, IntoResponse, Response},
    routing::get,
    Router,
};
use futures_util::{SinkExt, StreamExt};
use serde::Deserialize;
use std::sync::{
    atomic::{AtomicU64, Ordering},
    Arc,
};
use tokio::{
    sync::{mpsc, watch},
    time::{timeout, Duration, Instant},
};
use tower_http::services::ServeDir;
#[derive(Clone)]
pub struct App {
    pub tokens: Arc<[String; 3]>,
    pub index: Arc<str>,
    pub bus: mpsc::Sender<Packet>,
    pub seq: Arc<AtomicU64>,
    pub global: watch::Receiver<Outbound>,
}
// A socket, including a slow one, may skip intermediate watch values.
// Acknowledge the atlas only after the frame was actually sent.
pub struct Outbound {
    pub text: Arc<str>,
    pub atlas: bool,
}
impl Outbound {
    pub fn plain(text: Arc<str>) -> Self {
        Self { text, atlas: false }
    }
}
pub struct Peer {
    pub version: u64,
    pub browser: bool,
    pub output: watch::Sender<Outbound>,
}
pub enum Body {
    Join(Peer),
    Leave,
    AtlasSent,
    Data(String),
}
pub struct Packet {
    pub slot: usize,
    pub version: u64,
    pub body: Body,
    pub at: Instant,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Probe {
    echo: u8,
}
#[derive(Deserialize)]
struct Auth {
    slot: usize,
    token: String,
    browser: Option<u8>,
}
impl App {
    fn authorized(&self, a: &Auth) -> bool {
        self.tokens.get(a.slot) == Some(&a.token)
    }
}
async fn html(State(app): State<App>, Query(a): Query<Auth>) -> Response {
    if !app.authorized(&a) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    Html(app.index.to_string()).into_response()
}
async fn player(ws: WebSocketUpgrade, State(app): State<App>, Query(a): Query<Auth>) -> Response {
    if !app.authorized(&a) {
        return StatusCode::UNAUTHORIZED.into_response();
    }
    ws.max_message_size(2048).max_frame_size(2048).on_upgrade(move |socket| session(socket, app, Some(a)))
}
async fn global(ws: WebSocketUpgrade, State(app): State<App>) -> Response {
    ws.max_message_size(2048).max_frame_size(2048).on_upgrade(move |socket| session(socket, app, None))
}
async fn session(socket: WebSocket, app: App, auth: Option<Auth>) {
    let (mut tx, mut rx) = socket.split();
    let version = app.seq.fetch_add(1, Ordering::Relaxed);
    let slot = auth.as_ref().map_or(3, |a| a.slot);
    let packet = |body| Packet { slot, version, body, at: Instant::now() };
    let mut source = if let Some(a) = auth {
        let (output, rx) = watch::channel(Outbound::plain(Arc::from("")));
        let peer = Peer { version, browser: a.browser == Some(1), output };
        if app.bus.send(packet(Body::Join(peer))).await.is_err() {
            return;
        }
        rx
    } else {
        let mut rx = app.global.clone();
        rx.mark_changed();
        rx
    };
    // Permit one reply per delivered frame, even when a scheduling pause
    // groups several replies into one read. An integer accounts for the
    // outstanding replies. We never retain a queue of old observations.
    // Keep a little slack for class changes and the three browser probes.
    let mut credits = 7u32;
    let mut probes = 0;
    loop {
        tokio::select! {
            ready=source.changed()=>{
                if ready.is_err(){break}
                let (text,atlas)={
                    let next=source.borrow_and_update();
                    (next.text.to_string(),next.atlas)
                };
                if !text.is_empty() {
                    if !matches!(timeout(Duration::from_secs(2),tx.send(Message::Text(text.into()))).await,Ok(Ok(()))){break}
                    if atlas && slot<3 {
                        // If the bus is currently full, the next observation
                        // still carries the map. Do not delay order processing.
                        let _ = app.bus.try_send(packet(Body::AtlasSent));
                    }
                    credits = credits.saturating_add(1).max(8);
                }
            }
            item=rx.next()=>{
                if slot<3 && matches!(&item,Some(Ok(Message::Text(_) | Message::Binary(_)))) {
                    if credits == 0 {
                        eprintln!(r#"{{"kind":"seat_drop","slot":{slot},"cause":"unsolicited"}}"#);
                        break
                    }
                    credits -= 1;
                }
                match item{
                    Some(Ok(Message::Text(data))) if slot<3 =>{
                        // Browser WebSocket APIs cannot send control-frame
                        // pings. Allow three small application echoes per seat
                        // connection for measuring the actual proxied path.
                        if probes<3&&data.len()<=64&&data.contains("echo"){
                            if let Ok(Probe{echo: echo @ 1..=3})=expedition::wire::decode::<Probe>(&data){
                                probes+=1;
                                let pong=Message::Text(format!(r#"{{"type":"echo","echo":{echo}}}"#).into());
                                if !matches!(timeout(Duration::from_secs(1),tx.send(pong)).await,Ok(Ok(()))){break}
                                continue
                            }
                        }
                        // Backpressure a delayed sender at the bounded bus.
                        // The stamped receive time and the round checks still
                        // exclude every stale or duplicate action.
                        if app.bus.send(packet(Body::Data(data.to_string()))).await.is_err(){break}
                    }
                    Some(Ok(Message::Ping(_)))=>{ // tungstenite queues the matching control frame
                        if !matches!(timeout(Duration::from_secs(1),tx.flush()).await,Ok(Ok(()))){break}
                    }
                    Some(Ok(Message::Pong(_)))=>{}
                    Some(Ok(Message::Binary(_))) if slot<3 =>{
                        if app.bus.send(packet(Body::Data(String::new()))).await.is_err(){break}
                    }
                    Some(Ok(Message::Close(_)))|None|Some(Err(_))=>break,
                    _=>{}
                }
            }
        }
    }
    if slot < 3 {
        let _ = app.bus.send(packet(Body::Leave)).await;
    }
    let _ = timeout(Duration::from_millis(200), tx.close()).await;
}
pub fn router(app: App, root: &str) -> Router {
    // Serve the untouched viewer files everywhere. The game image also
    // carries precalculated gzip siblings of the compressible assets only.
    // No compression work is charged against the simulation during play.
    Router::new()
        .nest_service("/client/assets", ServeDir::new(format!("{root}/assets")).precompressed_gzip())
        .nest_service("/client/licenses", ServeDir::new(format!("{root}/licenses")))
        .route_service(
            "/client/rules.wasm",
            tower_http::services::ServeFile::new(format!("{root}/rules.wasm")).precompressed_gzip(),
        )
        .route_service(
            "/client/elevation.bin",
            tower_http::services::ServeFile::new(format!("{root}/elevation.bin")).precompressed_gzip(),
        )
        .layer(axum::middleware::map_response(|mut response: Response| async move {
            response.headers_mut().append(
                axum::http::header::VARY,
                axum::http::HeaderValue::from_static("Accept-Encoding"),
            );
            response
        }))
        .route("/healthz", get(|| async { "ok" }))
        .route("/client/player", get(html))
        .route("/client/global", get(|State(app): State<App>| async move { Html(app.index.to_string()) }))
        .route("/player", get(player))
        .route("/global", get(global))
        .with_state(app)
}
