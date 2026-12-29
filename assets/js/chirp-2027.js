/* chirp-2027.js · Dec 26 2026, Dec 28 2026 (one look, one voice) · Chirp, the pearl-white chat bubble character (window.AVAPuff).
   Three identical copies: assets/js/, ai100x/assets/js/ and the aichauffeur repo assets/js/. Change all three together.
   ONE Chirp on every site (Shane, Dec 28 2026): the same pearl white, the same bright edge, the same soft dark shadow, on light and on
   dark pages. The brand name a page passes in is kept for the page's own checks; it no longer colors anything.
   Built from the Dec 26 master sketch, with the four production safeguards:
   1. ONE traveling drawing surface per page. Every other place shows a still picture of Chirp.
   2. No 3D on a device, or "reduce motion" on: a crisp still picture of Chirp. Never a line of error text.
   3. The voice level rests at 0. The belly light and the smile move only with a real sound level passed in.
   4. One star per screen: the surface draws only for the one place that is on screen, and sleeps when the tab is hidden.

   var c = AVAPuff.slot(el, { brand: 'ava' | 'aic' | 'ai100x', size: 72, rank: 1 });
   c.mood('idleBubble' | 'earPeek' | 'barPeek' | 'sayHi' | 'fullRun' | 'trot' | 'roll' | 'flip' | 'listen' | 'think' | 'talk' | 'handPoint' | 'cheer' | 'calmStepBack', ms)
   c.look(x, y)  c.voice(0..1)  c.blink()  c.hop()  c.happy(ms)  c.brand('aic')  c.tint('teal' | 'slate' | null)  c.star()  c.destroy()
   AVAPuff.mood(name)  AVAPuff.brand(name)  AVAPuff.voice(level)  AVAPuff.svg()  AVAPuff.info()
   AVAPuff.fresh([lines])  the first of these lines that was not said yet in this visit, or ''
   AVAPuff.say(host, line, place, ms, clear)  one short line in one small bubble  AVAPuff.hush()  it goes away
   Only this file draws Chirp. It makes no sound, opens no microphone and sends nothing anywhere. */
(function (w, d) {
  'use strict';
  if (w.AVAPuff) return;
  var FS = ['precision highp float;',
    'uniform vec2 R;uniform vec3 P,Q;uniform vec2 S;uniform vec4 L,F,H,Y,N,D;uniform vec3 C,O,V;uniform float A,X;',
    'float sm(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}',
    'float cap(vec3 p,vec3 a,vec3 b,float r1,float r2){vec3 q=p-a,d=b-a;float h=clamp(dot(q,d)/max(dot(d,d),1e-4),0.,1.);return length(q-d*h)-mix(r1,r2,h);}',
    'float ell(vec3 p,vec3 r){float k=length(p/r);return (k-1.)*min(r.x,min(r.y,r.z));}',
    'float al(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return dot(p-a,d)/max(dot(d,d),.02);}',
    'mat2 rt(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}',
    'mat2 M1,M2,M3;vec3 E0,E1,E2,E3;',
    'vec3 loc(vec3 p){p-=P;p.xy=M1*p.xy;p.xz=M2*p.xz;p.yz=M3*p.yz;return p/vec3(S.x,S.y,S.x);}',
    'float arm(vec3 p,vec2 c,float s,float f){vec3 h=vec3(c,.2),o=vec3(s*.44,-.1,.06);float r=D.w;vec2 g=normalize(c-o.xy+vec2(s*.001,0.));vec3 q=p-h;',
    'float d=ell(q,vec3(.125,.13,.115)*r*(1.-.12*f));d=sm(d,cap(q,vec3(0.),vec3(-g.y*s,g.x*s,.25)*.13*r,.055*r,.045*r),.05);',
    'if(f>.05)d=sm(d,cap(q,vec3(0.),vec3(g,.1)*.27*f*r,.058*r,.048*r),.04);',
    'return sm(d,cap(p,o,h,.085*r,.07*r),.07);}',
    'float leg(vec3 p,vec2 c,float s){float r=D.w*(1.+N.x);return sm(ell(p-vec3(c,.1),vec3(.155,.11,.19)*r),cap(p,vec3(s*.2,-.38,0.),vec3(c.x,c.y+.05,.03),.11*r,.085*r),.08);}',
    'float map(vec3 w){vec3 p=loc(w);',
    'float d=ell(p,vec3(.6*D.x,.55,.52*D.x));d=sm(d,cap(p,vec3(-.3,-.25,-.05),vec3(-.6*D.x-.03,-.5,-.05),.2,.035),.16);',
    'float e=min(cap(p,E0,E1,.13*D.z,.115*D.z),cap(p,E2,E3,.13*D.z,.115*D.z));d=sm(d,e,.13);',
    'float t=min(leg(p,F.xy,-1.),leg(p,F.zw,1.));t=min(t,min(arm(p,H.xy,-1.,0.),arm(p,H.zw,1.,N.z)));',
    'return sm(d,t,.07)*min(S.x,S.y)*.85;}',
    'float tip(vec3 p,vec3 a,vec3 b,float r){return smoothstep(.09,.0,cap(p,a,b,r,r))*smoothstep(.1,1.1,al(p.xy,a.xy,b.xy));}',
    'void main(){M1=rt(Q.z);M2=rt(Q.x);M3=rt(Q.y);vec2 u=(gl_FragCoord.xy*2.-R)/R.y*1.607;u.x+=X;',
    'float ez=D.z;E0=vec3(-.25*D.x,.3-.13*L.w*(1.-min(L.x*2.,1.)),0.);E2=vec3(.25*D.x,.3-.13*L.w*(1.-min(L.y*2.,1.)),0.);',
    'E1=E0+vec3(mix(-.05-.1*L.x,-.41,L.z),mix(.09+.44*L.x*ez,-.16,L.z),.03+.1*L.z);E3=E2+vec3(mix(.05+.1*L.y,.41,L.z),mix(.09+.44*L.y*ez,-.16,L.z),.03+.1*L.z);',
    'vec3 ro=vec3(u,3.),rd=vec3(0.,0.,-1.);float t=1.,tn=1.,mn=9.,m=9.,px=3./R.y,bd=length(u-P.xy),br=1.25*S.y+.75;',
    'if(bd<br)for(int i=0;i<80;i++){m=map(ro+rd*t);if(m<mn){mn=m;tn=t;}if(m<.002)break;t+=m;if(t>4.4)break;}',
    'float mo=max(mn,0.),fa=smoothstep(br,br*.72,bd);vec2 gq=(u-vec2(P.x,-.6))/vec2(.62-.5*A,.1);',
    'float ga=(exp(-mo*11.)*.3+exp(-mo*3.6)*.12)*clamp((O.z-.5)*2.,0.,1.)*fa;',
    'float sh=max(.55*exp(-mo/(px*1.7)),.34*exp(-mo*8.)*(.35+.65*smoothstep(.35,-.45,u.y-P.y))*fa);sh=1.-(1.-sh)*(1.-.4*exp(-dot(gq,gq)*1.6)*(1.-min(A*1.6,.75)));',
    'vec4 gl=vec4(C*ga,ga*.5);gl+=vec4(vec3(.02,.03,.07)*sh,sh)*(1.-gl.a);',
    'float al1=m<.002?1.:smoothstep(px,.001,mn);if(al1<=0.){gl_FragColor=gl;return;}',
    'vec3 w=ro+rd*tn;vec2 e=vec2(.004,0.);',
    'vec3 n=normalize(vec3(map(w+e.xyy)-map(w-e.xyy),map(w+e.yxy)-map(w-e.yxy),map(w+e.yyx)-map(w-e.yyx)));',
    'vec3 p=loc(w),l=normalize(vec3(-.45,.85,.8));float ed=1.-max(n.z,0.),df=max(dot(n,l),0.),up=.5+.5*n.y;',
    'float li=max(tip(p,vec3(-.44,-.1,.06),vec3(H.xy,.2),.13),tip(p,vec3(.44,-.1,.06),vec3(H.zw+normalize(H.zw-vec2(.439,-.1))*.2*N.z,.2),.14));',
    'float bo=smoothstep(.0,.05,ell(p,vec3(.6*D.x,.55,.52*D.x)));li*=bo;',
    /* one pearl on every site: a white body, a cool shade under it, darker where two parts meet, a warm and cool sheen */
    'float ao=clamp(.3+.95*map(w+n*.16)/.16,0.,1.);',
    'vec3 col=mix(vec3(.6,.63,.72),vec3(.968,.964,.958),smoothstep(.02,.92,.66*df+.42*up));',
    'col*=mix(vec3(.7,.73,.83),vec3(1.),ao);col+=.022*cos(vec3(0.,2.1,4.2)+n.y*4.-n.x*3.)*ed;',
    /* the crisp edge: one bright spot from the key light, a bright line inside the edge on the lit side, a thin dark line at the edge itself */
    'col+=.42*pow(max(dot(n,normalize(l+vec3(0.,0.,1.))),0.),70.);',
    'col=mix(col,vec3(1.),smoothstep(.46,.66,ed)*smoothstep(.95,.8,ed)*(.12+.88*smoothstep(-.25,.55,n.y-n.x*.45))*.9);',
    'col=mix(col,vec3(.27,.3,.39),smoothstep(.86,1.,ed)*.8);',
    'float in1=smoothstep(.02,-.02,cap(vec3(p.xy,0.),vec3(mix(E0.xy,E1.xy,.45),0.),vec3(E1.xy,0.),.05*ez,.055*ez)),in2=smoothstep(.02,-.02,cap(vec3(p.xy,0.),vec3(mix(E2.xy,E3.xy,.45),0.),vec3(E3.xy,0.),.05*ez,.055*ez));',
    'col=mix(col,vec3(1.,.66,.6),max(in1,in2)*step(0.,p.z)*bo*.75);',
    'vec2 by=p.xy-vec2(0.,-.36);float bl=exp(-dot(by,by)*22.)*(1.-li)*step(0.,p.z);col=mix(col,mix(C,vec3(1.),.35+.4*exp(-dot(by,by)*90.)),bl*V.x);',
    'if(p.z>0.&&li<.6){vec2 c=vec2(Y.x*.035,.05+Y.y*.03);float ey=D.y;',
    'for(int i=0;i<2;i++){float s=i==0?-1.:1.;vec2 q=(p.xy-c-vec2(s*.225,.02))/ey;',
    'vec2 er=vec2(.108,.15*max(Y.z,.05));float el=(length(q/er)-1.)*.11,ar=max(abs(length(q+vec2(0.,.05))-.1)-.022,-q.y-.03);',
    'float k=smoothstep(.008,-.008,mix(el,ar,Y.w)),rim=smoothstep(.026,.004,el)*(1.-Y.w);',
    'vec2 z=q-vec2(Y.x*.018,Y.y*.02);',
    'col=mix(col,min(col*1.12+.03,vec3(1.)),rim);',
    'vec3 ec=mix(vec3(.045,.04,.07),vec3(.34,.27,.42),smoothstep(-.02,-.16,q.y)*.55*(1.-Y.w));',
    'ec=mix(ec,vec3(1.),(smoothstep(.007,-.007,length(z-vec2(-.032,.055))-.034)+smoothstep(.007,-.007,length(z-vec2(.034,-.05))-.016)*.9)*(1.-Y.w)*smoothstep(.2,.6,Y.z));',
    'col=mix(col,ec,k);',
    'if(N.w>.05){float b=smoothstep(1.,.1,length((p.xy-c-vec2(s*.37,-.15))/vec2(.11,.07)));col=mix(col,vec3(1.,.62,.56),b*.42*N.w);}}',
    'if(V.z>.05){vec2 q=(p.xy-c-vec2(0.,-.115))/vec2(.042,.031);float r=length(q);vec3 nc=mix(vec3(.96,.56,.48),vec3(1.,.8,.73),smoothstep(.9,.0,length(q-vec2(-.25,.4))));',
    'col=mix(col*mix(1.,.93,smoothstep(1.7,1.,r)),nc,smoothstep(1.12,.88,r)*V.z);}',
    'if(O.y>.05){vec2 q=p.xy-c-vec2(0.,-.205);q.y-=(2.6-5.*N.y)*q.x*q.x;float h=.0095+.06*O.x;q.y+=h*.6;',
    'vec2 wd=vec2(.1+.02*O.x,h);float d=(length(q/wd)-1.)*min(wd.x,wd.y*2.);float k=smoothstep(.007,-.007,d);',
    'vec3 mc=mix(vec3(.2,.05,.08),vec3(1.,.5,.48),smoothstep(-.1*h,-.7*h,q.y));',
    'col=mix(col,mix(vec3(.2,.09,.11),mc,smoothstep(.15,.4,O.x)),k*O.y);}',
    '}',
    'gl_FragColor=vec4(min(col,1.)*al1,al1)+gl*(1.-al1);}'].join('\n');
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  /* Dec 28 2026 (Shane): one pearl-white Chirp on every site. The brand no longer colors it. These are the colors of the belly light and the
     halo only: peach at rest, teal while it listens, slate when it steps back. */
  var CO = { pearl: [1, .58, .45], teal: [.05, .74, .68], slate: [.42, .48, .6] };
  var BR = { ava: 'red', aic: 'gold', ai100x: 'blue', red: 'red', gold: 'gold', blue: 'blue' };
  var AL = { idleBubble: 'idle', earPeek: 'perk', barPeek: 'peek', sayHi: 'hi', handPoint: 'big', fullRun: 'run', trot: 'trot', roll: 'roll', flip: 'flip', listen: 'ear', think: 'think', talk: 'talk', cheer: 'yay', calmStepBack: 'sad' };
  var K = { D: 4, V: 3, P: 3, Q: 3, S: 2, L: 4, F: 4, H: 4, Y: 4, N: 4, C: 3, O: 3 }, KEYS = Object.keys(K);
  var ks = { D: [120, 20], V: [260, 26], P: [190, 17], Q: [120, 14], S: [300, 17], L: [190, 13], F: [900, 46], H: [190, 15], Y: [420, 34], N: [260, 24], C: [90, 19], O: [600, 44] };
  var FLOOR = -.58, SPAN = 2.6, TROT = 8.2, ROLL = [.24, 1.2], TUCK = /idle|sad|perk|flip|roll/;
  var mq = w.matchMedia ? w.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var slots = [], star = null, cv = null, g = null, U = {}, dead = false, lost = false, raf = 0, last = 0, T = 0, ql = 1, slow = 0, n = 0, cssW = 0, shift = 0;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function still() { var h = d.documentElement; return mq.matches || h.hasAttribute('data-reduce-motion') || h.classList.contains('lw-still'); }   /* lw-still: the page's Pause motion switch */

  /* the still picture: used with no 3D, with "reduce motion", and in every place that is not the star */
  function svg() {
    var id = 'chp' + (++n), f = 'fill="url(#' + id;
    function ear(x, r) { return '<g transform="rotate(' + r + ' ' + x + ' 34)"><rect x="' + (x - 6.5) + '" y="13" width="13" height="30" rx="6.5" ' + f + 'l)"/><rect x="' + (x - 2.6) + '" y="17.5" width="5.2" height="17" rx="2.6" fill="#FFA99A" stroke="none"/></g>'; }
    function eye(x) { return '<ellipse cx="' + x + '" cy="60" rx="7.2" ry="9.8" fill="#0B0A12"/><circle cx="' + (x - 2.4) + '" cy="55.8" r="2.5" fill="#fff"/><circle cx="' + (x + 2.4) + '" cy="63.8" r="1.1" fill="#fff"/><ellipse cx="' + (x < 60 ? 34 : 86) + '" cy="72" rx="7" ry="4.2" fill="#FF9E8F" opacity=".45"/>'; }
    return '<svg class="chirp-svg" viewBox="0 0 120 120" focusable="false" aria-hidden="true"><defs>' +
      '<radialGradient id="' + id + 'b" cx=".38" cy=".26" r=".82"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".52" stop-color="#F6F6F5"/><stop offset=".8" stop-color="#D3D8E3"/><stop offset="1" stop-color="#949DB3"/></radialGradient>' +
      '<linearGradient id="' + id + 'l" x1=".2" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#E8EAF0"/><stop offset="1" stop-color="#A9B1C4"/></linearGradient>' +
      '<radialGradient id="' + id + 'g"><stop offset="0" stop-color="#05070F" stop-opacity=".42"/><stop offset="1" stop-color="#05070F" stop-opacity="0"/></radialGradient></defs>' +
      '<ellipse cx="60" cy="107" rx="40" ry="6.5" ' + f + 'g)"/>' +
      '<g stroke="#454D60" stroke-width="1.5" stroke-linejoin="round">' + ear(44, -9) + ear(76, 9) +
      '<ellipse cx="46" cy="100" rx="11.5" ry="7" ' + f + 'l)"/><ellipse cx="74" cy="100" rx="11.5" ry="7" ' + f + 'l)"/>' +
      '<path d="M34 80L15 103l30-11z" ' + f + 'l)"/><ellipse cx="60" cy="64" rx="42" ry="37" ' + f + 'b)"/>' +
      '<ellipse cx="18" cy="70" rx="8" ry="9" ' + f + 'l)"/><ellipse cx="102" cy="70" rx="8" ry="9" ' + f + 'l)"/></g>' +
      '<path d="M25 51C29 39 43 31 57 30.5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>' + eye(46) + eye(74) +
      '<ellipse cx="60" cy="70.5" rx="2.7" ry="2" fill="#F29078"/>' +
      '<path d="M53 76.5q7 5 14 0" fill="none" stroke="#33171C" stroke-width="1.7" stroke-linecap="round"/></svg>';
  }

  /* ---- where each part of Chirp wants to be, for one place at one moment ---- */
  function em(s) { return !s.frz && s.over && T < s.overU ? s.over : s.m; }
  function base(s, m) {
    var u = TUCK.test(m);
    return { D: [1.02, 1, 1, 1], V: [0, 0, 1], P: [0, 0, 0], Q: [0, 0, 0], S: [1, 1], L: [.45, .45, 0, 0], F: u ? [-.16, -.24, .16, -.24] : [-.22, -.7, .22, -.7],
      H: u ? [-.2, -.08, .2, -.08] : [-.78, -.26, .78, -.26], Y: [0, 0, 1, 0], N: [0, 0, 0, 1], C: CO[s.tn] || CO.pearl, O: [0, 1, .45] };
  }
  function goal(s, t) {
    var m = em(s), z = base(s, m), e = t - (s.over && m === s.over && !s.frz && T < s.overU ? s.o0 : s.t0), sn = Math.sin, b = s.vl, en = 0, ft = TUCK.test(m) ? .58 : .82, c, f = 0, fs;
    /* calm: one slow breath every 4.6 seconds (Dec 26 2026) */
    var bw = s.calm ? 1.3659 : 2.4, hw = s.calm ? 1.3659 : 2.1;
    s.rot = 0; z.S[1] *= 1 + .015 * sn(t * bw); z.S[0] *= 1 - .01 * sn(t * bw);
    z.H[1] += .03 * sn(t * hw); z.H[3] += .03 * sn(t * hw + 1);
    if (t > s.next) { s.act = Math.floor(Math.random() * 4); s.next = t + 1.6 + Math.random() * 1.4; }
    if (s.act === 1 && !/idle|sad|perk|peek|flip|roll|ear|talk|big/.test(m)) { z.Y[0] = .8; z.Q[0] = -.3; z.Q[2] = -.05; }
    if (s.act === 2 && !/idle|sad|perk|peek|flip|roll|ear|talk|big/.test(m)) { z.Y[0] = -.8; z.Y[1] = .3; z.Q[0] = .3; z.Q[2] = .06; }
    if (m === 'idle' && s.calm) {
      /* calm: no wave, no glance away, no hop. One soft ear perk in each 14 seconds, and none while the page scrolls. */
      z.L = [0, 0, 0, 1]; c = e % 14;
      if (!s.frz && c > 6 && c < 7.6) { en = .5; z.L[1] = .6; z.O[2] = .55; }
    } else if (m === 'idle') {
      z.L = [0, 0, 0, 1]; c = e % 13;
      if (c > 2 && c < 4.2) { en = .8; z.L[1] = .8 + .1 * sn(t * 9); z.Y[0] = .8; z.Y[1] = .4; z.Q[0] = -.22; z.Q[2] = -.08; z.O[2] = .6; }
      if (c > 5.4 && c < 8) { en = 1; z.H[2] = .78; z.H[3] = .2 + .09 * sn(t * 10); z.Y[0] = .5; z.O[0] = .2; z.O[2] = .65; }
      if (c > 9 && c < 10.3) { z.Y[0] = -.9; z.Q[0] = .3; z.Q[2] = .05; }
      if (c > 11 && c < 11.05) s.hop = t;
    }
    if (m === 'perk') {
      c = e % 4; z.L = [0, 0, 0, 1];
      if (c > .25 && c < 3.6) { en = .9; z.L[1] = .95 + .12 * sn(t * 9); z.Y = [.8, .5, 1.08, 0]; z.Q = [-.24, 0, -.1]; z.O[2] = .8; if (c > 1.3) { z.L[0] = .9; z.Y[0] = .2; z.Q[0] = -.05; z.Q[2] = .03; } }
    }
    if (m === 'peek') {
      c = e % 5; en = .9; z.H = [-.8, .06, .8, .06]; z.L = [.55, .55, 0, 0]; z.N[3] = .6;
      if (c > 1.5 && c < 2.3) { z.Y = [-1, .1, 1, 0]; z.Q[0] = .3; } if (c >= 2.3 && c < 3.2) { z.Y = [1, .1, 1, 0]; z.Q[0] = -.3; } if (c > 4.2) z.Y[3] = 1;
    }
    if (m === 'flip') {
      c = e % 2.4; f = Math.min(1, Math.max(0, (c - .35) / .75)); fs = f * f * (3 - 2 * f); z.L = [0, 0, 0, 1]; s.rot = -6.2832 * (f < 1 ? fs : 0);
      if (c < .3) { z.S = [1.14, .78]; z.Y[2] = .6; }
      if (c > 1.15) { en = 1; z.L = [.7, .7, 0, 0]; z.H = [-.76, .34, .76, .34]; z.F = [-.24, -.7, .24, -.7]; ft = .82; z.Y[3] = 1; z.O[0] = .7; z.O[2] = 1; z.V[0] = .7; }
    }
    if (m === 'roll') {
      /* the one slow somersault (Dec 28 2026): tuck, once over the way it walks, up again. The ball stays on the ground: whoever moves the seat
         moves it by one turn's worth of ground in the same second (ROLL: wait, turn). */
      f = clamp((e - ROLL[0]) / ROLL[1], 0, 1); fs = f * f * (3 - 2 * f); s.rot = -(s.dir || 1) * 6.2832 * (f < 1 ? fs : 0);
      z.L = [0, 0, 0, 1]; z.Y = [0, 0, f > .05 && f < .95 ? .12 : 1, 0]; if (e < ROLL[0]) { z.S = [1.1, .84]; }
      if (f >= 1) { z.L = [.5, .5, 0, 0]; z.Y[3] = 1; z.O[0] = .3; z.S = e < ROLL[0] + ROLL[1] + .14 ? [1.08, .88] : [1, 1]; }
    }
    /* the two live moves, big enough to read on a phone (Dec 28 2026). Talk: the mouth, the belly light, the hands and the body follow the
       agent's real sound. Listen: it leans in, one hand goes up to the ear, and both ears move with the visitor's real sound. */
    if (m === 'talk') { en = .6 + .4 * b; z.O[0] = .12 + 1.05 * b; z.S = [1 - .05 * b, 1 + .1 * b]; z.H = [-.8, -.1 + .26 * b + .08 * sn(t * 2.6), .8, -.02 + .34 * b + .1 * sn(t * 3.1)]; z.L[0] = .4 + .2 * b; z.L[1] = .4 + .2 * b; z.Q[2] = .05 * sn(t * 2.1); z.O[2] = .45 + .7 * b; z.V[0] = .2 + .95 * b; }
    if (m === 'hi') { en = 1; z.H = [-.78, -.28, .74 + .07 * sn(t * 6), .32]; z.Y = [0, .1, 1, sn(t * 1.7) > .2 ? 1 : 0]; z.Q = [0, 0, .05 * sn(t * 3)]; z.O[0] = .3; z.V[0] = .4; }
    if (m === 'ear') { en = .55 + .45 * b; z.L[0] = .55 + .6 * b + .1 * sn(t * 2.2); z.L[1] = .95 + .35 * b - .1 * sn(t * 2.2); z.H = [-.76, -.3, .74, .3 + .1 * b]; z.Y = [.35, .3, 1.06 + .1 * b, 0]; z.Q = [-.16, .04, -.13 + .05 * sn(t * 1.4) - .06 * b]; z.S = [1 + .02 * b, 1 - .03 * b]; z.O[2] = .8 + .25 * b; z.V[0] = .15 + .45 * b; }
    if (m === 'think') { en = .78 + .22 * sn(t * 6); z.L = [.55 + .12 * sn(t * 6), .55 - .12 * sn(t * 6), 0, 0]; z.Y = [.55, .9, 1, 0]; z.Q = [-.15, .1, -.08]; z.H = [-.74, -.3, .5, -.24 + .02 * sn(t * 9)]; z.V[0] = .3 + .3 * sn(t * 6); }
    if (m === 'big') {
      en = 1; var ax = s.pt ? s.pt[0] : .8, ay = s.pt ? s.pt[1] : .62, sd = ax < 0 ? -1 : 1, aa, rl; ax = Math.max(Math.abs(ax), Math.abs(ay) * .75); aa = Math.sqrt(ax * ax + ay * ay) || 1; rl = .56 + .02 * sn(t * 5);
      if (sd > 0) { z.H = [-.76, -.24, .44 + ax / aa * rl, -.1 + ay / aa * rl]; z.N[2] = 1; } else z.H = [-.44 - ax / aa * rl, -.1 + ay / aa * rl, .76, -.24];
      z.Q[0] = -.12 * sd; z.Q[2] = -.03 * sd; z.Y = [.8 * sd, .6, 1, 0]; z.O[0] = .1 + .6 * b; z.O[2] = .7; z.V[0] = .2 + .6 * b;
    }
    if (m === 'yay') { en = 1; z.H = [-.76, .44 + .1 * sn(t * 7), .76, .44 - .1 * sn(t * 7)]; z.Y = [0, .2, 1, 1]; z.Q = [0, 0, .09 * sn(t * 3.5)]; z.O[0] = .9; z.O[2] = 1; z.V[0] = .7; z.L = [.8, .8, 0, 0]; if (t - s.hop > 1.15) s.hop = t; }
    if (m === 'sad') { z.S[0] *= .96; z.S[1] *= .95; z.L = [.45, .45, 1, 0]; z.Y = [0, -.15 - .12 * sn(t * 1.6), .8, 0]; z.Q = [0, -.12 - .07 * sn(t * 1.6), .05]; z.N = [0, .42, 0, .4]; z.O[2] = .24; z.V[0] = .12; }
    if (m === 'run') {
      en = 1; var ph = e * 13, dd = s.dir || 1, sw = [sn(ph), -sn(ph)], up = [Math.max(0, Math.cos(ph)), Math.max(0, -Math.cos(ph))];
      z.S = [.8, .8 + .03 * Math.abs(sn(ph))]; z.N[0] = .28; z.F = [-.19 + dd * .22 * sw[0], -.72 + .22 * up[0], .19 + dd * .22 * sw[1], -.72 + .22 * up[1]];
      z.H = [-.76, -.1 + .18 * sw[1], .76, -.1 + .18 * sw[0]]; z.Q = [-dd * .5, 0, -dd * .13]; z.Y = [dd * .7, 0, 1, 0]; z.O[0] = .45; z.O[2] = .9; z.L = [.5, .5, 0, 0];
    }
    if (m === 'trot') {
      /* Dec 28 2026 (Shane): slow and cute. Little feet, one small bounce a step, the body rocks from foot to foot, the ears flop. */
      en = .7; var th = e * TROT, d2 = s.dir || 1, sa = sn(th), fa = Math.max(0, sa), fb = Math.max(0, -sa), hopU = Math.abs(sa);
      z.S = [1 + .05 * (1 - hopU), .95 + .07 * hopU]; z.F = [-.23 + d2 * .07 * Math.cos(th), -.72 + .3 * fa, .23 - d2 * .07 * Math.cos(th), -.72 + .3 * fb];
      z.H = [-.77, -.2 + .1 * fb, .77, -.2 + .1 * fa]; z.Q = [-d2 * .26, 0, .075 * sa]; z.Y = [d2 * .55, .05, 1, 0]; z.O[0] = .18; z.O[2] = .8; z.L = [.2 + .14 * hopU, .2 + .14 * hopU, 0, 0];
    }
    z.V[1] = en; z.V[0] *= .82;
    if (s.lk && m !== 'peek' && m !== 'roll') { z.Y[0] = s.lk[0]; z.Y[1] = s.lk[1]; if (m !== 'run' && m !== 'trot') z.Q[0] = -s.lk[0] * .35; }
    if (t < s.happyU && m !== 'sad') { z.Y[3] = 1; z.O[0] = Math.max(z.O[0], .3); }
    var fl = s.fl = FLOOR + ft * z.S[1], j = t - s.hop; z.P[1] = fl + (m === 'trot' ? .17 * Math.abs(sn(e * TROT)) : 0);   /* the bounce in the trot: up on each step, down between them */
    if (s.calm && m === 'idle' && !s.frz) z.P[1] = fl + .04 + .04 * sn(t * 1.3659);   /* about one pixel of float, never more than 2.5 */
    if (j >= 0 && j < .75 && m !== 'sad' && !s.frz) { if (j < .17) { z.S[0] *= 1.13; z.S[1] *= .76; z.P[1] = FLOOR + ft * z.S[1]; z.Y[2] = .15; } else { var h = (j - .17) / .58; z.P[1] = fl + 1.1 * h * (1 - h); z.S[0] *= .95; z.S[1] *= 1.07; } }
    if (j >= .75 && j < .92 && m !== 'sad' && !s.frz) { z.S[0] *= 1.12; z.S[1] *= .8; z.P[1] = FLOOR + ft * z.S[1]; }   /* the landing: one soft squash */
    if (m === 'flip' && s.rot) z.P[1] += 1.2 * f * (1 - f);
    if (t > s.blink && m !== 'peek' && m !== 'roll') { z.Y[2] = .05; if (t > s.blink + .11) s.blink = t + 1.4 + Math.random() * 2.6; }
    return z;
  }
  function step(s, t, dt) {
    var z = goal(s, t), k, a, i;
    for (var q = 0; q < KEYS.length; q++) { k = KEYS[q]; a = ks[k]; for (i = 0; i < K[k]; i++) { s.v[k][i] += ((z[k][i] - s.st[k][i]) * a[0] - s.v[k][i] * a[1]) * dt; s.st[k][i] += s.v[k][i] * dt; } }
  }
  function settle(s) { for (var i = 0; i < 160; i++) { T += .008; step(s, T, .008); } }

  /* ---- the one drawing surface ---- */
  function gl() {
    if (dead) return false; if (g) return true;
    try {
      if (!cv) {
        cv = d.createElement('canvas'); cv.className = 'chirp-cv'; cv.setAttribute('aria-hidden', 'true');
        cv.addEventListener('webglcontextlost', function (e) { e.preventDefault(); lost = true; g = null; halt(); slots.forEach(function (s) { s.el.classList.remove('is-live'); }); });
        cv.addEventListener('webglcontextrestored', function () { lost = false; g = null; if (gl()) { size(); wake(); } });
      }
      var x = cv.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'low-power' });
      if (!x) { dead = true; return false; }
      var p = x.createProgram(), ok = true;
      [[x.VERTEX_SHADER, VS], [x.FRAGMENT_SHADER, FS]].forEach(function (o) { var h = x.createShader(o[0]); x.shaderSource(h, o[1]); x.compileShader(h); if (!x.getShaderParameter(h, x.COMPILE_STATUS)) ok = false; x.attachShader(p, h); });
      x.linkProgram(p); if (!ok || !x.getProgramParameter(p, x.LINK_STATUS)) { dead = true; return false; }
      x.useProgram(p); x.bindBuffer(x.ARRAY_BUFFER, x.createBuffer()); x.bufferData(x.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), x.STATIC_DRAW);
      var al = x.getAttribLocation(p, 'a'); x.enableVertexAttribArray(al); x.vertexAttribPointer(al, 2, x.FLOAT, false, 0, 0);
      KEYS.concat('R', 'A', 'X').forEach(function (k) { U[k] = x.getUniformLocation(p, k); });
      g = x; return true;
    } catch (e) { dead = true; g = null; return false; }
  }
  /* wide: the seat's own width when the browser has just told us (ResizeObserver), so nothing is measured twice */
  function size(wide) {
    if (!star || !cv) return;
    if (star.fit) star.size = (wide > 0 ? Math.round(wide) : star.el.offsetWidth) || star.size;
    var px = Math.round(star.size * SPAN), dp = ql * Math.min(Math.max(w.devicePixelRatio || 1, 1.5), 2);
    cv.style.width = cv.style.height = px + 'px'; cv.width = cv.height = Math.round(px * dp); cssW = px; edge();
  }
  /* the drawing surface is wider than Chirp so the ears and hands have room. Near the right side of the page it slides back
     inside the page, and Chirp is drawn that much to the right, so the page never grows sideways.
     Dec 28 2026: the page is never measured inside an animation frame. It is measured once when the size of the seat or the
     page changes (ResizeObserver), once when a scroll or a turn of the phone has settled, and once when a slide starts and
     ends. The answer is kept until the next such move. */
  var edgeT = 0, moveT = 0, ro = null, roEl = null, watchT = 0;
  function touch() { w.clearTimeout(edgeT); edgeT = w.setTimeout(edge, 0); }
  function settle() { w.clearTimeout(edgeT); edgeT = w.setTimeout(edge, 140); }
  function moved(e) { return !!(star && e && e.target && e.target.nodeType === 1 && e.target.contains(star.el)); }
  function moveOn(e) { if (!moved(e)) return; touch(); w.clearTimeout(moveT); moveT = w.setTimeout(edge, 700); }
  function moveOff(e) { if (moved(e)) touch(); }
  function watch() {
    if (!w.ResizeObserver) return;
    if (!ro) {
      ro = new ResizeObserver(function (list) {
        for (var i = 0; i < list.length; i++) if (star && star.fit && list[i].target === star.el) {
          var b = list[i].borderBoxSize, wide = b && b[0] ? b[0].inlineSize : list[i].contentRect.width;
          if (wide > 0 && Math.round(wide) !== star.size) { size(wide); draw(); return; }
        }
        edge();
      });
      ro.observe(d.documentElement);
    }
    if (roEl !== (star && star.el)) { if (roEl) ro.unobserve(roEl); roEl = star ? star.el : null; if (roEl) ro.observe(roEl); }
  }
  function edge() {
    if (!star || !cv || !cssW) return;
    var r = cv.getBoundingClientRect(), vw = d.documentElement.clientWidth, k = r.width / cssW || 1, over = r.right - vw, next = shift;
    if (over > 0) next = shift - over / k - 1; else if (shift < 0) next = Math.min(0, shift - over / k - 1);
    next = Math.max(-cssW, Math.min(0, next));
    if (Math.abs(next - shift) > .5) { shift = next; cv.style.transform = 'translate3d(calc(-50% + ' + shift.toFixed(1) + 'px),-50%,0)'; }
  }
  function draw() {
    if (!g || !star) return; var s = star;
    g.viewport(0, 0, cv.width, cv.height); g.uniform2f(U.R, cv.width, cv.height); g.uniform1f(U.A, clamp(s.st.P[1] - s.fl, 0, .6)); g.uniform1f(U.X, cssW ? shift * 2 / cssW * 1.607 : 0);
    KEYS.forEach(function (k) {
      var a = s.st[k].slice();
      if (k === 'L' || k === 'O' || k === 'V' || k === 'D') a = a.map(function (v) { return Math.max(0, v); });
      if (k === 'Y') { a[2] = Math.max(.02, a[2]); a[3] = clamp(a[3], 0, 1); }
      if (k === 'Q') a[2] += s.rot;
      g['uniform' + K[k] + 'fv'](U[k], a);
    });
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (!s.el.classList.contains('is-live')) s.el.classList.add('is-live');
  }
  function loop(now) {
    raf = 0; if (!star || d.hidden || lost || still()) return;
    var dt = Math.min(.05, (now - last) / 1000 || .016); last = now; slow = slow * .96 + dt * .04;
    if (slow > .04 && ql > .5) { ql *= .75; slow = .02; w.setTimeout(function () { size(); draw(); }, 0); }
    for (var i = 0, m = Math.ceil(dt / .008); i < m; i++) { T += dt / m; step(star, T, dt / m); }
    draw();
    if (star && !raf) raf = w.requestAnimationFrame(loop);
  }
  /* a place can be hidden without any signal: look again now and then, outside the frame, and only while Chirp is moving */
  function look() { pick(); if (!ro && star && star.fit && star.el.offsetWidth && star.el.offsetWidth !== star.size) { size(); draw(); } }
  function halt() { if (raf) { w.cancelAnimationFrame(raf); raf = 0; } w.clearInterval(watchT); watchT = 0; }
  function wake() { if (!raf && star && !d.hidden && !lost && !still() && g) { last = w.performance.now(); raf = w.requestAnimationFrame(loop); if (!watchT) watchT = w.setInterval(look, 900); } }
  function seen(s) { return s.vis && !s.off && s.el.isConnected && s.el.offsetParent !== null; }
  /* choose the one place that gets the moving Chirp: on screen, highest rank, most recently used */
  function pick() {
    var best = null;
    if (!still() && !dead) slots.forEach(function (s) { if (seen(s) && (!best || s.rank > best.rank || (s.rank === best.rank && s.touch > best.touch))) best = s; });
    if (best === star) { if (star) wake(); return; }
    if (star) star.el.classList.remove('is-live');
    star = best;
    if (!star) { halt(); if (cv && cv.parentNode) cv.parentNode.removeChild(cv); return; }
    if (!gl()) { star = null; return; }
    shift = 0; cv.style.transform = ''; star.live.appendChild(cv); watch(); size(); draw(); wake();
  }
  var io = w.IntersectionObserver ? new IntersectionObserver(function (list) {
    list.forEach(function (en) { for (var i = 0; i < slots.length; i++) if (slots[i].el === en.target) slots[i].vis = en.isIntersecting; });
    pick();
  }, { rootMargin: '40px' }) : null;
  d.addEventListener('visibilitychange', function () { if (d.hidden) halt(); else pick(); });
  function motion() { if (still()) { hush(true); halt(); slots.forEach(function (s) { s.el.classList.remove('is-live'); }); star = null; if (cv && cv.parentNode) cv.parentNode.removeChild(cv); } else pick(); }
  if (mq.addEventListener) mq.addEventListener('change', motion); else if (mq.addListener) mq.addListener(motion);
  /* Pause motion was switched on or off: every Chirp goes to its still picture, or back */
  var wasStill = still();
  if (w.MutationObserver) new MutationObserver(function () { var now = still(); if (now !== wasStill) { wasStill = now; motion(); } }).observe(d.documentElement, { attributes: true, attributeFilter: ['class', 'data-reduce-motion'] });
  w.addEventListener('resize', function () { if (star) { size(); draw(); } });
  w.addEventListener('scroll', settle, { passive: true });
  w.addEventListener('orientationchange', settle);
  if (w.visualViewport) { w.visualViewport.addEventListener('resize', settle); w.visualViewport.addEventListener('scroll', settle); }
  ['transitionrun', 'animationstart'].forEach(function (ev) { d.addEventListener(ev, moveOn, true); });
  ['transitionend', 'transitioncancel', 'animationend', 'animationcancel'].forEach(function (ev) { d.addEventListener(ev, moveOff, true); });

  function slot(el, opt) {
    opt = opt || {};
    var s = { el: el, fit: !!opt.fit, size: opt.size || 72, rank: opt.rank || 1, touch: 0, vis: !io, off: false, calm: !!opt.calm, frz: false, m: 'idle', over: null, overU: 0, t0: T, o0: T, c: BR[opt.brand] || 'red', tn: null, vl: 0, lk: null, pt: null, dir: 1,
      hop: -9, blink: T + 1.5, next: T + 2, act: 0, rot: 0, happyU: 0, fl: 0, st: null, v: {} }, me;
    el.classList.add('chirp'); el.setAttribute('aria-hidden', 'true'); el.setAttribute('data-chirp', s.c); if (!s.fit) el.style.setProperty('--chirp-size', s.size + 'px');
    el.innerHTML = '<span class="chirp-still">' + svg() + '</span><span class="chirp-live"></span>';
    s.live = el.lastChild; s.st = base(s, 'idle'); s.st.P[1] = FLOOR + .58;
    KEYS.forEach(function (k) { s.st[k] = s.st[k].slice(); s.v[k] = s.st[k].map(function () { return 0; }); });
    slots.push(s); if (io) io.observe(el);
    me = {
      el: el,
      mood: function (x, ms) { x = AL[x] || x; if (!CO || !/^(idle|perk|peek|hi|big|run|trot|roll|flip|ear|think|talk|yay|sad)$/.test(x)) x = 'idle'; if (ms) { s.over = x; s.o0 = T; s.overU = T + ms / 1000; }   /* a short move starts at its own beginning */
        else { s.over = null; if (s.m !== x) { s.m = x; s.t0 = T; } } el.setAttribute('data-mood', em(s)); s.touch = ++n; return me; },
      now: function () { return em(s); },
      base: function () { return s.m; },
      look: function (x, y) { s.lk = x == null ? null : [clamp(x, -1, 1), clamp(y || 0, -1, 1)]; return me; },
      point: function (x, y) { s.pt = x == null ? null : [x, y]; return me; },
      face: function (dir) { s.dir = dir < 0 ? -1 : 1; return me; },
      voice: function (v) { s.vl = v == null || !(v > 0) ? 0 : clamp(+v, 0, 1); return me; },
      level: function () { return s.vl; },
      blink: function () { s.blink = T; return me; },
      hop: function () { if (!s.frz) s.hop = T; return me; },
      calm: function (v) { s.calm = !!v; return me; },
      tint: function (x) { s.tn = CO[x] ? x : null; if (s.tn) el.setAttribute('data-tint', x); else el.removeAttribute('data-tint'); return me; },   /* a short change of color; null: the brand's own */
      /* held still: the page is scrolling. No hop and no timed move until it is let go. */
      freeze: function (v) { s.frz = !!v; if (s.frz) { s.hop = -9; s.over = null; } el.setAttribute('data-mood', em(s)); return me; },
      happy: function (ms) { s.happyU = T + (ms || 600) / 1000; return me; },
      brand: function (x) { if (BR[x]) { s.c = BR[x]; el.setAttribute('data-chirp', s.c); el.firstChild.innerHTML = svg(); } return me; },
      size: function (px) { if (px && px !== s.size) { s.size = px; el.style.setProperty('--chirp-size', px + 'px'); if (star === s) { size(); draw(); } } return me; },
      rank: function (r) { s.rank = r; pick(); return me; },
      off: function (v) { s.off = !!v; pick(); return me; },
      star: function () { s.touch = ++n; pick(); return me; },
      live: function () { return star === s && !!raf; },
      destroy: function () { var i = slots.indexOf(s); if (i > -1) slots.splice(i, 1); if (io) io.unobserve(el); if (star === s) { star = null; pick(); } el.innerHTML = ''; el.classList.remove('chirp', 'is-live'); }
    };
    s.me = me; el.setAttribute('data-mood', 'idle');
    if (!io) pick(); else w.setTimeout(pick, 0);
    return me;
  }
  function each(f) { slots.forEach(function (s) { f(s.me); }); }
  /* ---- the short lines. One small pearl bubble on the page at a time, and a line is said once in a visit, by whichever Chirp says it
     first: the hero, the dashboard card, the Ask Chirp box or the corner button. No storage: no lines, so nothing can repeat.
     The words stay out of search results (data-nosnippet) and out of screen readers: they never say anything the page does not. ---- */
  var SAID = 'chirp-said', bub = null;
  function plain(x) { return String(x || '').replace(/\s+/g, ' ').trim(); }
  function told() { try { return JSON.parse(w.sessionStorage.getItem(SAID) || '[]'); } catch (e) { return null; } }
  function fresh(list) { var a = told(), i; if (a) for (i = 0; i < list.length; i++) if (a.indexOf(plain(list[i])) < 0) return list[i]; return ''; }
  function tell(line) { var a = told(); line = plain(line); if (!a || !line || a.indexOf(line) > -1) return false; a.push(line); try { w.sessionStorage.setItem(SAID, JSON.stringify(a)); } catch (e) { return false; } return true; }
  function drop(e) { if (e.parentNode) e.parentNode.removeChild(e); }
  function hush(now) { var b = bub; if (!b) return; bub = null; w.clearTimeout(b.t); b.e.classList.remove('is-in'); if (now === true) drop(b.e); else w.setTimeout(function () { drop(b.e); }, 220); }
  /* place(bubble) sets where it sits. clear(rect), when given, says if that spot is free of words and buttons: if not, nothing is said. */
  function say(host, line, place, ms, clear) {
    hush(true); if (still() || d.hidden || !line || !fresh([line])) return false;
    var e = d.createElement('span'); e.className = 'chirp-say'; e.setAttribute('aria-hidden', 'true'); e.setAttribute('data-nosnippet', ''); e.textContent = plain(line); host.appendChild(e); place(e);
    var r = e.getBoundingClientRect();
    if (r.left < 4 || r.right > d.documentElement.clientWidth - 4 || (clear && !clear(r)) || !tell(line)) { drop(e); return false; }
    bub = { e: e, t: w.setTimeout(hush, ms || 3400) }; void e.offsetWidth; e.classList.add('is-in'); return true;
  }
  w.AVAPuff = {
    fresh: fresh, tell: tell, say: say, hush: hush, saying: function () { return bub ? bub.e.textContent : ''; }, ROLL: ROLL,
    slot: slot, svg: function () { return svg(); }, pick: pick, touch: touch,
    mood: function (x, ms) { if (star) star.me.mood(x, ms); else if (slots[0]) slots[0].me.mood(x, ms); },
    brand: function (x) { each(function (m) { m.brand(x); }); },
    voice: function (v) { each(function (m) { m.voice(v); }); },
    info: function () { return { slots: slots.length, surfaces: d.querySelectorAll('canvas.chirp-cv').length, running: !!raf, webgl: !dead && !lost, still: still(), star: star ? star.el : null, mood: star ? em(star) : null, voice: star ? star.vl : 0, quality: ql }; }
  };
})(window, document);
