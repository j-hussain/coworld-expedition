// Shared by masonry, terrain and the translucent canals. The view direction
// and distance are in world metres, including on a reflection camera.
export const valleyAir = `
   float backlit=max(0.,dot(-view,sunDir));
   float phase=backlit*backlit;
   float dust=.5;
   if(depth>29.) dust=texture2D(dirt,vWorld.xz*.0017+vWorld.y*vec2(.003,.002)+clockTime*vec2(-.0011,.00027)).a;
   float valley=exp(-abs(.038*(vWorld.y-18.)-1.41*(dust-.51)));
   float fall=clamp((cameraPosition.y-vWorld.y+3.)*.008,0.,.25);
   float low=smoothstep(27.,158.,depth);
   float optical=max(.0001,depth/fogDepth);
   float fog=1.-exp(-optical*(.48+.29*low+phase*.26+.17*valley+fall));
   fog*=smoothstep(1.,19.,depth)*(.69+.24*valley+.07*night);
   vec3 haze=mix(zenith,fillLight,.65)+vec3(.006,.003,.009);
   vec3 bankLight=mix(horizon,fillLight,.31);
   haze=mix(haze,bankLight,clamp(.035+.44*valley+.19*phase-.18*night,.0,.94));
   float veil=low*valley*(.17+.13*phase);
   fog=clamp(fog+(1.-fog)*(veil+fall*low),0.,.96);
   if(inField>.5 && depth>29. && night<.99){
     // Sample drifting shafts in the plane perpendicular to the sunlight.
     // A common sampling point along each ray keeps the shafts continuous
     // across the rims of viaducts, mountain slopes and water.
     vec3 airPoint=cameraPosition-view*min(92.,depth*.65);
     vec2 projection=airPoint.xz-airPoint.y*(sunDir.xz/sunDir.y);
     float lightGap=texture2D(dirt,projection*mat2(.005,.002,-.003,.0058)+clockTime*vec2(-.0018,.00066)).a;
     float sunbreak=smoothstep(.39,.71,lightGap);
     float shaft=low*(1.-night)*(.027+.092*phase);
     haze+=sunlight*shaft*(sunbreak-.23);
     fog+=shaft*(sunbreak-.25)*(1.-fog);
   }
`
