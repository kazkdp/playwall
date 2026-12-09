import * as T from '@iwsdk/core';

export function inPool(object) {
  object.traverse(node => {
    for (const material of [].concat(node.material || [])) {
      material.stencilWrite = true;
      material.stencilRef = 128;
      material.stencilFunc = T.EqualStencilFunc;
      material.stencilWriteMask = 0;
    }
  });
}

export function makePool(root, width, height, waterY) {
  const mask = new T.Mesh(new T.PlaneGeometry(width - .008, height - .008),
    new T.MeshBasicMaterial({
      colorWrite: false, depthWrite: false, depthTest: false,
      stencilWrite: true, stencilRef: 128, stencilFunc: T.AlwaysStencilFunc,
      stencilZPass: T.ReplaceStencilOp, stencilFail: T.ReplaceStencilOp,
      stencilZFail: T.ReplaceStencilOp,
    }));
  mask.renderOrder = -90; mask.position.z = .001; root.add(mask);
  const world = new T.Group(); root.add(world);
  const sky = new T.Mesh(new T.PlaneGeometry(30, 24), new T.ShaderMaterial({
    vertexShader: `varying vec2 tex; void main() { tex=uv;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 tex; void main() {
      gl_FragColor=vec4(mix(vec3(.66,.79,.78),vec3(.25,.48,.63),
        smoothstep(.47,.66,tex.y)),1.);
      #include <colorspace_fragment>
    }`,
  }));
  sky.position.z = -6; world.add(sky);
  const waterMaterial = new T.ShaderMaterial({
    side: T.DoubleSide, uniforms: { time: { value: 0 }, body: { value: new T.Vector4() }, stroke: { value: 0 } },
    vertexShader: `varying vec3 p; void main() { p=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec3 p; uniform float time; uniform vec4 body; uniform float stroke;
      void main() {
        float waves=sin(p.x*11.+p.z*13.+time*1.3)+.5*sin(p.x*23.-p.z*8.-time);
        vec3 c=mix(vec3(.029,.19,.215),vec3(.27,.48,.47),smoothstep(0.,6.,-p.z));
        c+=vec3(.045,.075,.070)*smoothstep(1.08,1.44,waves)*(1.-smoothstep(1.,6.,-p.z));
        vec2 local=(p.xz-body.xy)/max(body.z,.001);
        float footprint=length((local-vec2(.38,-.06))*vec2(1.35,3.0));
        c*=1.-.34*exp(-footprint*footprint)*clamp(1.-body.w*2.,.68,1.15);
        float ring=fract(time*.78);
        float wake=exp(-38.*abs(footprint-.65-ring*.95))*(1.-ring);
        c+=vec3(.10,.17,.15)*wake*(.35+abs(stroke));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const water = new T.Mesh(
    new T.PlaneGeometry(24, 14).rotateX(-Math.PI / 2).translate(0, 0, -7), waterMaterial);
  water.position.y = waterY; world.add(water);
  // The visible water volume at the window's lower edge hides submerged geometry.
  const submergedHeight = Math.max(.01, height / 2 + waterY);
  const frontWater = new T.Mesh(new T.PlaneGeometry(width, submergedHeight + .02),
    new T.ShaderMaterial({
      vertexShader: `varying vec2 tex; void main(){tex=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 tex; void main(){
        gl_FragColor=vec4(mix(vec3(.022,.11,.14),vec3(.029,.19,.215),tex.y),1.);
        #include <colorspace_fragment>
      }`,
    }));
  frontWater.position.set(0, waterY - submergedHeight / 2, -.012);
  world.add(frontWater);
  const stoneGeometry = new T.IcosahedronGeometry(1, 3);
  const positions = stoneGeometry.attributes.position;
  const colors = [];
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), y = positions.getY(i), z = positions.getZ(i);
    const grain = Math.sin(x * 19 + y * 11) * Math.sin(z * 17 - y * 8);
    const tone = .30 + .12 * Math.max(0, y) + grain * .035;
    colors.push(tone * 1.07, tone * 1.03, tone * .87);
    positions.setXYZ(i, x * (1 + grain * .055), y * (1 + grain * .06), z * (1 + grain * .06));
  }
  stoneGeometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  stoneGeometry.computeVertexNormals();
  const stoneMaterial = new T.MeshStandardMaterial({ vertexColors: true, roughness: .96 });
  const rocks = new T.InstancedMesh(stoneGeometry, stoneMaterial, 18);
  const rock = new T.Object3D();
  for (let i = 0; i < rocks.count; i++) {
    const depth = .8 + Math.floor(i / 2) * .46;
    rock.position.set((i % 2 ? -1 : 1) * (width * .72 + depth * .30 + .19 * Math.sin(i * 1.7)), waterY - .12 + .045 * Math.cos(i * 1.4), -depth);
    rock.scale.set(.35 + .13 * Math.sin(i) ** 2, .18 + .1 * Math.cos(i) ** 2, .4);
    rock.rotation.y = i * 1.7; rock.updateMatrix(); rocks.setMatrixAt(i, rock.matrix);
  }
  world.add(rocks);
  const ripples = Array.from({ length: 6 }, () => {
    const mesh = new T.Mesh(new T.RingGeometry(.93, 1, 48).rotateX(-Math.PI / 2),
      new T.MeshBasicMaterial({ color: 0xc8f0db, transparent: true, depthWrite: false, side: T.DoubleSide }));
    mesh.visible = false; world.add(mesh); return { mesh, age: 2 };
  });
  // One instanced spray for all droplets, recycled on each splash.
  const spray = new T.InstancedMesh(new T.SphereGeometry(1, 8, 5),
    new T.MeshBasicMaterial({color:0xc1eee7}), 14);
  const dropPose = new T.Object3D(), origin = new T.Vector2();
  let sprayAge = 1;
  spray.frustumCulled = false; spray.visible = false; world.add(spray);
  inPool(world);
  let nextRipple = 0;
  return {
    followSeal(x, z, scale, lift, speed) {
      waterMaterial.uniforms.body.value.set(x, z, scale, lift);
      waterMaterial.uniforms.stroke.value = speed;
    },
    splash(x, z) {
      sprayAge = 0; origin.set(x,z);
      const ripple = ripples[nextRipple++ % ripples.length];
      ripple.age = 0; ripple.mesh.position.set(x, waterY + .006, z);
    },
    update(dt, time) {
      waterMaterial.uniforms.time.value = time;
      sprayAge += dt; spray.visible = sprayAge < .55;
      if (spray.visible) {
        for (let i = 0; i < spray.count; i++) {
          const angle = i * 2.4, spread = sprayAge * (.18 + (i % 4) * .07);
          const y = sprayAge * (1.05 + (i % 3) * .22 - 2.8 * sprayAge);
          dropPose.position.set(origin.x + Math.cos(angle)*spread, waterY + Math.max(0,y), origin.y + Math.sin(angle)*spread);
          const r = y > 0 ? .013*(1-sprayAge/.56) : .0001;
          dropPose.scale.set(r,1.65*r,r); dropPose.updateMatrix(); spray.setMatrixAt(i,dropPose.matrix);
        }
        spray.instanceMatrix.needsUpdate = true;
      }
      for (const ripple of ripples) {
        ripple.age += dt; ripple.mesh.visible = ripple.age < 1.3;
        if (ripple.mesh.visible) {
          ripple.mesh.scale.setScalar(.04 + ripple.age * .34);
          ripple.mesh.material.opacity = .55 * (1 - ripple.age / 1.3);
        }
      }
    },
  };
}

export function makeBall(radius) {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const colors = ['#e86c4e', '#fff4d2', '#269db5', '#ffbd47'];
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = colors[i % 4]; ctx.fillRect(i * 64, 0, 64, 256);
  }
  ctx.fillStyle = '#fff5d4';
  ctx.fillRect(0, 0, 512, 20); ctx.fillRect(0, 236, 512, 20);
  const map = new T.CanvasTexture(canvas); map.colorSpace = T.SRGBColorSpace;
  return new T.Mesh(new T.SphereGeometry(radius, 32, 20),
    new T.MeshStandardMaterial({ map, roughness: .58 }));
}

export function disposeTree(root) {
  const resources = new Set();
  root.traverse(node => {
    if (node.geometry) resources.add(node.geometry);
    if (node.skeleton) resources.add(node.skeleton);
    for (const material of [].concat(node.material || [])) {
      resources.add(material);
      for (const value of Object.values(material)) if (value?.isTexture) resources.add(value);
    }
  });
  for (const resource of resources) resource.dispose();
  root.removeFromParent();
}
