// The comparison T-Rex uses the original mesh, pose and four hit zones.
// Draw a pigment mask in its undeformed side elevation (tail to snout,
// crown to sole). Projecting across both flanks avoids the GLB's UV seams.
import { CanvasTexture, RepeatWrapping } from '@iwsdk/core';

export function makeRexMask() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / 878, canvas.height / 414);
  const fill = (strength, path) => {
    ctx.fillStyle = 'rgb(' + strength + ',0,0)';
    ctx.fill(new Path2D(path));
  };
  // Red stores the illustration. 0 reserves ivory, 128 is pure ball
  // colour, 255 pools dense ink. Layer broad folds before fine accents.
  fill(128, 'M0 0H878V414H0Z');
  fill(108, 'M0 292L282 210L462 178L524 115L588 254L454 302L0 310Z');
  fill(18, 'M0 295L171 259L344 229L467 213L540 236L659 165L721 89L786 73L878 120V286H0Z');
  // Back ridge and swept, tapering dorsal bars.
  fill(189, 'M0 0H788L713 44L660 123L607 103L526 121L435 163L294 202L0 295Z');
  fill(222, 'M204 210L230 201L247 238L214 220Z M300 174L340 151L354 208L311 191Z M398 128L444 118L464 190L418 157Z M485 89L529 76L551 169L515 136Z M570 58L612 55L625 147L597 124Z M654 62L705 20L682 108Z');
  fill(24, 'M267 227L306 210L294 224Z M362 199L408 179L392 198Z M469 170L500 151L493 167Z M555 150L585 135L577 150Z');
  // Face frame, brow, folded jaw and unpainted lower edge of the snout.
  fill(132, 'M695 40L757 1L878 36V99L797 82L703 62L669 117Z');
  fill(207, 'M700 61L776 0L878 56L796 32L773 18Z');
  fill(12, 'M703 61L794 83L854 111L834 151L746 124Z');
  fill(71, 'M796 81L878 86V114L848 107Z');
  fill(220, 'M843 65L858 66L853 72Z');
  // Ankles, folded toe caps and small pale cheek marks.
  fill(191, 'M435 332L483 352L545 320L525 366L559 410L490 414Z');
  fill(9, 'M535 415L556 389L575 414Z M566 415L580 398L610 415Z');
  for (const [x,y,r] of [[748,52,5],[762,58,3.5],[773,62,2.5],[610,153,6],[595,162,4],[583,170,3]]) {
    ctx.fillStyle = 'rgb(20,0,0)';
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.fill();
  }

  // Pack paper fibres into the spare channels. Reuse their mip chain for
  // coarse capillary edges and fine granulation without another texture.
  const pixels = ctx.getImageData(0,0,canvas.width,canvas.height);
  let seed = 593;
  for (let i=0; i<pixels.data.length; i+=4) {
    seed = (seed * 16807) % 2147483647;
    pixels.data[i+1] = seed & 255;
    pixels.data[i+2] = (seed >> 8) & 255;
  }
  ctx.putImageData(pixels,0,0);
  const mask = new CanvasTexture(canvas);
  mask.wrapS = mask.wrapT = RepeatWrapping;
  return mask;
}

export const REX_UNIFORMS = `
uniform sampler2D uRexMask;
uniform bool uTrialWash;`;

// Injected after the usual section lookup. The base cardstock is untouched
// until that section is struck. The eye alone retains its original ink.
export const REX_WASH = `
  vec3 rexLight = vec3(0.);
  if (uTrialWash) {
    vec3 p = vNormPos;
    vec2 uv = clamp(p.zy, vec2(.001),vec2(.999));
    vec2 fibreUV = uv + vec2(.17,-.33)*p.x;
    vec2 grain = texture2D(uRexMask, fibreUV*.085).gb - .5;
    vec2 speck = texture2D(uRexMask, fibreUV*.43).gb - .5;
    float edge = grain.x*.043 + speck.y*.017;
    // Keep the four anatomical divisions, feathering their joins as
    // adjacent washes reach them. Each colour has its own travelling edge.
    float head = smoothstep(.595,.685,p.y+edge)*smoothstep(.46,.54,p.z+edge);
    float trunk = smoothstep(.41,.51,p.y+edge);
    float rightLeg = smoothstep(.45,.55,p.x+edge);
    vec4 weights = vec4(head, (1.-head)*trunk,
      (1.-trunk)*(1.-rightLeg), (1.-trunk)*rightLeg);
    vec3 ink = vec3(0.);
    float pulse = 0.;
    for (int i=0; i<4; i++) {
      float reveal = uZoneReveal[i];
      if (weights[i] > .001 && reveal > .001) {
        vec3 hit = clamp((uZoneHitPos[i]-uBBoxMin)/(uBBoxMax-uBBoxMin),0.,1.);
        float travel = length((p-hit)*vec3(.48,.82,1.));
        float border = 1.05*reveal - travel + edge*2.1 + grain.y*.032;
        float wash = max(smoothstep(-.043,.045,border),smoothstep(.86,1.,reveal));
        float coverage = weights[i]*wash;
        vec3 hue = uZoneTint[i];
        if (uZoneRainbow[i] > .5) {
          float band = p.z + .62*p.y + .2*p.x;
          hue = .52+.46*cos(6.2831853*(band+vec3(0.,.667,.333)));
        }
        ink += hue*coverage;
        _mask += coverage;
        // A second, sharp ridge of light runs behind each wash from its own hit.
        pulse += coverage*(1.-smoothstep(.025,.155,abs(border-.19)))
               * (1.-smoothstep(.83,1.,reveal));
        _wetEdge += coverage*(1.-smoothstep(.018,.078,abs(border-.028)))*(1.-smoothstep(.78,1.,reveal));
      }
    }
    ink /= max(.0001,_mask);
    // Bring the leg folds forward over the pale belly in side projection.
    float dye = texture2D(uRexMask, clamp(uv+grain*.003,.001,.999)).r*2.;
    float thigh = smoothstep(.12,.27,abs(p.x-.5)) *
      smoothstep(.48,.565,p.z)*(1.-smoothstep(.65,.71,p.z))*smoothstep(.27,.43,p.y);
    dye = mix(dye,max(dye,1.04),thigh);
    float strength = dye + speck.x*.13 + grain.y*.1 + _wetEdge*.44;
    vec3 colour = mix(vec3(.99,.94,.84),ink,clamp(.73+.27*strength,0.,1.));
    colour *= exp2(-2.05*max(0.,strength-1.));
    colour *= mix(vec3(.54,.57,.67),vec3(1.08,1.04,.99),smoothstep(.05,.95,_key));
    colour *= (1.-.36*_inkEdge)*(1.+.08*speck.y);
    float eye = (1.-smoothstep(.012,.024,length((p.zy-vec2(.887,.925))*vec2(2.,1.))))
              * (1.-smoothstep(.045,.16,_luma));
    colour = mix(colour,vec3(.018,.012,.028),eye);
    // Follow the hand-cut dorsal plates, jaw folds and ankle cuffs. Leave
    // the printed recesses dark so the miniature still reads as paper.
    float crest = smoothstep(1.33,1.71,dye);
    float notch = 1.-smoothstep(.11,.21,dye);
    float trim = (.55*crest+.38*notch)*(1.-.5*_inkEdge);
    rexLight = (1.-eye)*(_mask*ink*(.25+.16*_key)
             + mix(ink,vec3(1.,.92,.76),.42)*(pulse*(.36+trim)+.42*trim*_mask));
    diffuseColor.rgb = mix(_cardstock,colour,clamp(_mask,0.,1.));
  }`;
