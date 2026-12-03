import {DirectionalLight, Group, HemisphereLight, Mesh, PCFShadowMap, Scene, WebGLRenderer} from 'three';

export function lightDuel(renderer:WebGLRenderer, scene:Scene, player:Group, opponent:Group) {
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=PCFShadowMap;

  const sky=new HemisphereLight(0xe5edfa,0x8b8073,1.0);
  const sun=new DirectionalLight(0xffe2bb,2.1);
  sun.position.set(-6,10,4);
  sun.castShadow=true;
  // Both fighters stay on the central paving. Spend the shadow map on that part of the court.
  const camera=sun.shadow.camera;
  camera.layers.enable(2); // The player's own head stays in the shadow pass at eye level.
  camera.left=-7;camera.right=7;camera.top=7;camera.bottom=-7;
  camera.near=.5;camera.far=26;camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024,1024);
  sun.shadow.normalBias=.012;
  sun.shadow.bias=-.00025;
  const rim=new DirectionalLight(0xc9e6f4,1.12);
  rim.position.set(3,5,-6);
  scene.add(sky,sun,rim);
  for(const figure of [player,opponent]) {
    figure.traverse(part=>{
      if(part instanceof Mesh){part.castShadow=true;part.receiveShadow=true;}
    });
  }
  return ()=>sun.shadow.dispose();
}
