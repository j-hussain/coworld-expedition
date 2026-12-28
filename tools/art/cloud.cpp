// Offline density and self-shadow integral for the moving high cloud layer.
// R = opacity, G = solar transmittance, B = diffuse sky. No baked sky colours.
#include <cmath>
#include <algorithm>
#include <array>
#include <vector>
#include <cstdio>
#include <thread>
#include <atomic>
#include <random>
constexpr int W=4096,H=1024,N=128;
float field[N*N*N];
struct V{
 float x,y,z;
 V operator+(V q)const{return {x+q.x,y+q.y,z+q.z};}
 V operator*(float n)const{return {x*n,y*n,z*n};}
};
const V light{-0.54f,0.45f,-0.71f};
float sample(int x,int y,int z){return field[(x&127)+((y&127)<<7)+((z&127)<<14)];}
float smooth(float x){return x*x*(3.f-2.f*x);}
float mix(float x,float y,float u){return x+(y-x)*u;}
float noise(V v){
 int x=floorf(v.x),y=floorf(v.y),z=floorf(v.z);
 float u=smooth(v.x-x),w=smooth(v.y-y),k=smooth(v.z-z);
 auto slice=[&](int z){
  return mix(mix(sample(x,y,z),sample(x+1,y,z),u),mix(sample(x,y+1,z),sample(x+1,y+1,z),u),w);
 };
 return mix(slice(z),slice(z+1),k);
}
float sat(float v){return std::clamp(v,0.f,1.f);}
float density(V p,int count){
 // Two wind strata. A slanted column samples both the near dark ceiling
 // and more distant broken towers of cloud. Turbulence eats the edges.
 float h=p.y;
 float front=std::abs(h-1.34f);
 float top=std::abs(h-1.92f);
 if(h<.91f || h>2.54f)return 0.f;
 p.x=1.53f*p.x+.31f*h; p.z*=1.47f; p.y*=1.81f;
 float broad=noise(p*.49f)*.52f+noise(p*1.15f)*.32f;
 float bank=noise(V{p.z*.36f+23.f,h,p.x*.39f});
 float envelope=std::min(front*front*1.32f,top*top*.94f+.27f-.31f*bank);
 // Break the lower cloud deck into shredded shelves. Displace the
 // silhouette as well as reducing density in the gaps.
 float shear=noise(V{p.x*2.6f,h*.74f,p.z*2.6f});
 float base=(broad-.505f)-envelope+.099f*(shear-.52f);
 if(base<-.142f)return 0.f;
 p=p*2.22f;
 float a=.165f;
 for(int i=0;i<count;i++){
   base+=a*(.574f-std::abs(noise(p)-.45f)*1.87f);
   p={p.z*2.09f+15.f,p.x*2.11f-21.f,p.y*2.04f};a*=.623f;
 }
 return sat(base*7.73f)*smooth(sat((h-.91f)*6.f));
}
unsigned char pixel[H][W][3];
std::atomic<int> next{0};
void worker(){
 for(int y;(y=next++)<H;){
  std::mt19937 rng(3471+y);
  float v=(y+.5f)/H;
  float elevation=std::max(.055f,v*v*1.571f);
  float dy=sinf(elevation);
  for(int x=0;x<W;x++){
   float az=(x+.5f)/W*6.28318530718f;
   V dir{sinf(az)*cosf(elevation),dy,cosf(az)*cosf(elevation)};
   float t=.92f/dy,step=std::max(.014f,.0092f/dy),total=1.f,sun=0.f,sky=0.f;
   t+=step*(rng()%1000)/1000.f;
   for(int i=0;i<176 && total>.005f;i++,t+=step){
    V p=dir*t;if(p.y>2.54f)break;
    float d=density(p,7);if(d<=0.f)continue;
    float shadow=0.f;
    for(float r=.032f;r<1.78f;r*=1.54f)shadow+=density(p+light*r,4)*r;
    float alpha=(1.f-expf(-d*step*9.2f))*total;
    sun+=alpha*expf(-shadow*1.57f);
    sky+=alpha*sat(.32f+(p.y-1.f)*.71f-.14f*d-.25f*density(p+V{0,.35f,0},2));
    total-=alpha;
   }
   float o=1.f-total;
   pixel[y][x][0]=sat(o)*255;
   pixel[y][x][1]=sat(sun)*255;
   pixel[y][x][2]=sat(sky)*255;
  }
 }
}
// Follow the local slope of each sunlit edge with layers of short, broken
// strokes. Apply to the transport channels together, so the pigment still
// tracks the hour and the storm. Sample from the unpainted field throughout.
unsigned char painted[H][W][3];
void scumble(){
 std::mt19937 rng(71047);
 auto unit=[&](){return (rng()&65535)/65535.f;};
 auto value=[](int x,int y){
   auto p=pixel[std::clamp(y,0,H-1)][x&(W-1)];
   return p[1]+p[2]*.38f+p[0]*.47f;
 };
 for(int y=0;y<H;y++)for(int x=0;x<W;x++)for(int c=0;c<3;c++)
   painted[y][x][c]=pixel[y][x][c];
 for(int radius:{16,8,4}){
  for(int n=0;n<2*W*H/(radius*radius);n++){
   int x=rng()%W,y=rng()%H;
   int r=radius/2;
   float gx=value(x+r,y)-value(x-r,y),gy=value(x,y+r)-value(x,y-r);
   float a=atan2f(-gx,gy)+.28f*(unit()-.5f);
   if(fabsf(gx)+fabsf(gy)<23)a=.24f+.48f*(unit()-.5f);
   float cs=cosf(a),sn=sinf(a);
   float length=radius*(.5f+.5f*unit()),width=radius*(.14f+.22f*unit());
   float light=.944f+.112f*unit(),load=radius==4?.32f:.24f;
   for(int i=-radius;i<=radius;i++)for(int j=-radius;j<=radius;j++){
    int ty=y+i,tx=(x+j)&(W-1);if(ty<0||ty>=H)continue;
    float u=(cs*j+sn*i)/length,v=(cs*i-sn*j)/width+.24f*u*u;
    float edge=1.f-v*v-u*u*.86f;
    if(edge<=0.f)continue;
    float alpha=load*sat(5*edge)*(.83f+.17f*cosf(v*14+u));
    for(int c=0;c<3;c++){
     auto &dest=painted[ty][tx][c];
     dest=std::min(255.f,mix(dest,pixel[y][x][c]*(c==0?1.f:light),alpha)+.5f);
    }
   }
  }
 }
}
int main(){
 std::mt19937 random(8162);
 for(auto &v:field)v=(random()%65536)/65535.f;
 std::array<std::thread,5> threads;
 for(auto &thread:threads)thread=std::thread(worker);
 for(auto &thread:threads)thread.join();
 scumble();
 std::printf("P6\n%d %d\n255\n",W,H);
 for(int j=H-1;j>=0;--j)std::fwrite(painted[j],1,sizeof(pixel[j]),stdout);
}
