/* Matrice searchlight. The scene uses Three r128's legacy light attenuation. */
(function(root){
  'use strict';
  function createSearchlight(T,scene){
    // A narrow cone and broad penumbra keep the illuminated area readable
    // without a hard edge. Legacy attenuation is strongest near the aircraft.
    const light=new T.SpotLight(0xffedcf,0,95,.19,.72,3.2);
    light.castShadow=false;
    scene.add(light,light.target);
    let enabled=false;
    function setEnabled(on){
      enabled=!!on;
      // Keep the light in the scene so switching it does not recompile shaders.
      light.intensity=enabled?.85:0;
    }
    function update(x,y,z,yaw,pitch){
      if(!enabled)return;
      const horizontal=Math.cos(pitch);
      light.position.set(x,y,z);
      light.target.position.set(x+Math.sin(yaw)*horizontal,y+Math.sin(pitch),
        z-Math.cos(yaw)*horizontal);
    }
    return {setEnabled,update};
  }
  if(typeof module!=='undefined'&&module.exports)module.exports={createSearchlight};
  else root.createSearchlight=createSearchlight;
})(typeof window!=='undefined'?window:globalThis);
