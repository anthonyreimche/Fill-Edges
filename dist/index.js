//#region src/measure.ts
var e = .18, t = -1e3, n = {
	from: -10,
	to: 4
};
function r(e, t) {
	let { width: r, height: i, data: a } = e, o = new Float32Array(r), s = new Float32Array(r);
	for (let e = 0; e < r; e++) {
		let c = (e + .5) / r, l = 0;
		for (let n = 0; n < i; n++) {
			let o = a[(n * r + e) * 4 + 1];
			l += t ? o / f(t, c, (n + .5) / i, 1) : o;
		}
		o[e] = Math.max(e > 0 ? o[e - 1] + 1e-6 : -Infinity, Math.log2(Math.max(1e-9, l / i))), s[e] = n.from + (n.to - n.from) * c;
	}
	return {
		gave: o,
		had: s
	};
}
function i({ gave: e, had: t }, n) {
	let r = Math.log2(Math.max(1e-9, n)), i = 0, a = e.length - 1;
	for (; a - i > 1;) {
		let t = i + a >> 1;
		e[t] <= r ? i = t : a = t;
	}
	return r <= e[0] ? 2 ** (t[0] + r - e[0]) : r >= e[a] ? 2 ** (t[a] + r - e[a]) : 2 ** (t[i] + (t[a] - t[i]) * (r - e[i]) / (e[a] - e[i]));
}
var a = (e, t, n) => .2126 * e + .7152 * t + .0722 * n;
function o(e, t, n) {
	let { width: r, height: o, data: s } = e, c = new Float32Array(r * o * 3);
	for (let e = 0; e < o; e++) for (let l = 0; l < r; l++) {
		let u = e * r + l, d = (l + .5) / r, p = (e + .5) / o;
		for (let e = 0; e < 3; e++) c[u * 3 + e] = s[u * 4 + e] / (t ? f(t, d, p, e) : 1);
		let m = a(c[u * 3], c[u * 3 + 1], c[u * 3 + 2]);
		if (m <= 0) continue;
		let h = i(n, m) / m;
		for (let e = 0; e < 3; e++) c[u * 3 + e] *= h;
	}
	return {
		w: r,
		h: o,
		rgb: c
	};
}
var s = .001;
function c(e) {
	let { data: t, width: n, height: r } = e, i = n >> 1, a = r >> 1, o = new Uint8Array(i * a).fill(1), c = !1;
	for (let e = 0; e < r; e++) for (let l = 0; l < n; l++) {
		let u = t[(e * n + l) * 4], d = t[(e * n + l) * 4 + 1];
		(Math.abs(u - (l + .5) / n) > s || Math.abs(d - (e + .5) / r) > s) && (c = !0);
		let f = Math.floor(u * i), p = Math.floor(d * a);
		f >= 0 && p >= 0 && f < i && p < a && (o[p * i + f] = 0);
	}
	if (!c) return null;
	let d = u(o, i, a);
	if (!d.includes(1)) return null;
	let f = d.slice();
	return d.forEach((e, t) => {
		if (e) for (let e of l(t, i, a)) f[e] = 1;
	}), {
		w: i,
		h: a,
		cells: f
	};
}
function l(e, t, n) {
	let r = e % t, i = [];
	return r > 0 && i.push(e - 1), r < t - 1 && i.push(e + 1), e >= t && i.push(e - t), e + t < t * n && i.push(e + t), i;
}
function u(e, t, n) {
	let r = new Uint8Array(t * n), i = [], a = (t) => {
		e[t] && !r[t] && (r[t] = 1, i.push(t));
	};
	for (let e = 0; e < t; e++) for (let r of [0, n - 1]) a(r * t + e);
	for (let e = 0; e < n; e++) for (let n of [0, t - 1]) a(e * t + n);
	for (let e = 0; e < i.length; e++) l(i[e], t, n).forEach(a);
	return r;
}
function d(e, t, n) {
	if (!e) return !1;
	let { w: r, h: i, cells: a } = e, o = Math.min(r - 1, Math.max(0, Math.floor(t * r)));
	return a[Math.min(i - 1, Math.max(0, Math.floor(n * i))) * r + o] === 1;
}
var f = (e, t, n, r) => Math.exp(p(e, t, n, r) - p(e, .5, .5, r));
function p({ w: e, h: t, log: n }, r, i, a) {
	let o = Math.min(e - 2, Math.max(0, Math.floor(r * e - .5))), s = Math.min(t - 2, Math.max(0, Math.floor(i * t - .5))), c = r * e - .5 - o, l = i * t - .5 - s, u = (t, r) => n[(r * e + t) * 3 + a];
	return (u(o, s) * (1 - c) + u(o + 1, s) * c) * (1 - l) + (u(o, s + 1) * (1 - c) + u(o + 1, s + 1) * c) * l;
}
var m = 5e-4;
function h(e, t, n = null) {
	let { data: r, width: i, height: a } = e, o = {
		l: 0,
		t: 0,
		r: 0,
		b: 0,
		shown: !1
	}, s = 1 / i, c = 1 / a;
	for (let e = 0; e < a; e++) for (let a = 0; a < i; a++) {
		let l = r[(e * i + a) * 4], u = r[(e * i + a) * 4 + 1];
		if (!Number.isFinite(l) || !Number.isFinite(u) || Math.max(-l, -u, l - 1, u - 1) <= m && !d(n, l, u)) continue;
		o.l = Math.max(o.l, -l), o.t = Math.max(o.t, -u), o.r = Math.max(o.r, l - 1), o.b = Math.max(o.b, u - 1);
		let f = (a + .5) * s, p = (e + .5) * c;
		f > t.x - s && f < t.x + t.width + s && p > t.y - c && p < t.y + t.height + c && (o.shown = !0);
	}
	return o;
}
var g = 32, _ = .004, v = .5, y = [
	1024,
	768,
	512
], b = 32e4;
function ee(e, t) {
	let n = t >= 1, r = n ? 1 : t, i = n ? 1 / t : 1, a = (e, t) => e <= 0 ? 0 : Math.min(Math.ceil((e + _) * t * g), Math.floor(v * t * g)), o = {
		l: a(e.l, r),
		t: a(e.t, i),
		r: a(e.r, r),
		b: a(e.b, i)
	}, s = (e) => {
		let t = e / g, n = r * e, a = i * e;
		return (n + (o.l + o.r) * t) * (a + (o.t + o.b) * t) - n * a;
	}, c = y.find((e) => s(e) <= b) ?? y[y.length - 1], l = c / g;
	return {
		edge: c,
		margins: {
			l: o.l * l,
			t: o.t * l,
			r: o.r * l,
			b: o.b * l
		}
	};
}
var x = 320, S = .004;
function C(e, t = null) {
	let n = x / Math.max(e.width, e.height), r = Math.max(2, Math.round(e.width * n)), i = Math.max(2, Math.round(e.height * n)), a = new Float64Array(r * i * 3), o = new Float64Array(r * i);
	for (let n = 0; n < e.height; n++) {
		let s = Math.floor(n * i / e.height) * r;
		for (let i = 0; i < e.width; i++) {
			if (d(t, (i + .5) / e.width, (n + .5) / e.height)) continue;
			let c = s + Math.floor(i * r / e.width);
			o[c]++;
			for (let t = 0; t < 3; t++) a[c * 3 + t] += e.data[(n * e.width + i) * 4 + t];
		}
	}
	let s = new Float32Array(r * i * 3), c = Infinity, l = -Infinity;
	for (let e = 0; e < s.length; e++) {
		let t = o[Math.floor(e / 3)];
		t !== 0 && (s[e] = Math.log(Math.max(1e-4, a[e] / t)), c = Math.min(c, s[e]), l = Math.max(l, s[e]));
	}
	return te(s, o, r, i), l - c < S ? null : {
		w: r,
		h: i,
		log: s
	};
}
function te(e, t, n, r) {
	let i = Uint8Array.from(t, (e) => +(e > 0));
	if (i.includes(1)) for (; i.includes(0);) {
		let t = [];
		for (let a = 0; a < n * r; a++) {
			if (i[a]) continue;
			let o = l(a, n, r).filter((e) => i[e] === 1);
			if (o.length !== 0) {
				for (let t = 0; t < 3; t++) e[a * 3 + t] = o.reduce((n, r) => n + e[r * 3 + t], 0) / o.length;
				t.push(a);
			}
		}
		for (let e of t) i[e] = 1;
	}
}
//#endregion
//#region src/params.ts
var ne = "fill-edges", re = "fill-edges.panel", w = "fill-edges.place", T = "fill-edges.tone", E = "fill-edges.light", ie = "fill-edges.probe", D = "copyMap", O = "gainMap", k = "lightMap", A = {
	on: `${w}.on`,
	toneOn: `${T}.on`,
	lightOn: `${E}.on`,
	variation: `${w}.variation`,
	borders: `${w}.borders`,
	plain: `${w}.plain`,
	flat: `${T}.flat`,
	places: `${E}.places`,
	allPlaces: `${w}.allPlaces`
}, j = (e) => typeof e == "number" && Number.isFinite(e) ? e : 0;
function M(e) {
	return {
		on: j(e[A.on]) > .5,
		variation: Math.min(7, Math.max(0, Math.round(j(e[A.variation])))),
		borders: j(e[A.borders]) > .5
	};
}
var N = (e) => ({
	[A.on]: +!!e,
	[A.toneOn]: +!!e,
	[A.lightOn]: +!!e
}), ae = () => ({
	...N(!1),
	[A.variation]: void 0,
	[A.borders]: void 0
}), P = "none", oe = {
	places: {
		[A.places]: 1,
		[A.allPlaces]: 1
	},
	photo: { [A.plain]: 1 },
	light: {
		[A.plain]: 2,
		[A.flat]: 1
	},
	ramp: {
		[A.plain]: 1,
		[A.flat]: 2
	}
};
function F(e, t) {
	return {
		...e,
		...N(!1),
		...oe[t],
		[`${w}.${D}`]: P,
		[`${T}.${O}`]: P,
		[`${E}.${k}`]: P
	};
}
var se = ["flat-field-dark-frame."];
function ce(e) {
	return Object.fromEntries(Object.entries(e).filter(([e]) => se.some((t) => e.startsWith(t))));
}
function le(e) {
	return Object.fromEntries(Object.entries(e).filter(([e]) => !e.startsWith(`${ne}.`)));
}
//#endregion
//#region src/fill-worker.ts?worker&inline
var ue = "(function(){function e(e){let{w:t,h:n,rgb:r}=e,i=(e,t)=>t(r[e*3])&&t(r[e*3+1])&&t(r[e*3+2]),a=new Uint8Array(t*n),o=!1;for(let e of[e=>e<=2e-4,e=>e>=.995]){let r=new Uint8Array(t*n);for(let s=0;s<2*(t+n);s++){let c=s<t?s:s<2*t?(n-1)*t+s-t:s<2*t+n?(s-2*t)*t:(s-2*t-n)*t+t-1;if(r[c]||!i(c,e))continue;let l=[c];r[c]=1;for(let a=0;a<l.length;a++){let o=l[a],s=o%t;for(let a of[s>0?o-1:-1,s<t-1?o+1:-1,o-t,o+t])a<0||a>=t*n||r[a]||!i(a,e)||(r[a]=1,l.push(a))}if(!(l.length<t*n*5e-4)){for(let e of l)a[e]=1;o=!0}}}if(!o||a.every(e=>e===1))return null;for(let e=0;e<3;e++){let e=a.slice();for(let r=0;r<n;r++)for(let i=0;i<t;i++)if(e[r*t+i])for(let e=Math.max(0,r-1);e<=Math.min(n-1,r+1);e++)for(let n=Math.max(0,i-1);n<=Math.min(t-1,i+1);n++)a[e*t+n]=1}return a}let t=.004;function n(e,t,n,r){let{w:s,h:c,known:l}=e,u=a(e),d=new Int32Array(s*c).fill(-1),f=[];for(let e=0;e<s*c;e++)l[e]||(d[e]=f.length,f.push(e));let p=f.length,m=new Int32Array(p*4).fill(-1),h=new Float32Array(p*3),g=new Float32Array(p).fill(2e-4),_=e=>Math.min(.7,Math.max(-.7,e)),v=(t,n)=>{let{photo:r}=e,i=Math.min(r.x+r.w-1,Math.max(r.x,t));return(Math.min(r.y+r.h-1,Math.max(r.y,n))*s+i)*3};for(let n=0;n<p;n++){let r=f[n],a=r%s,o=Math.floor(r/s),p=t[2*r],y=t[2*r+1];for(let r=0;r<4;r++){let f=a+(r===0?1:r===1?-1:0),b=o+(r===2?1:r===3?-1:0);if(f<0||b<0||f>=s||b>=c)continue;let x=b*s+f;g[n]+=1;let S=v(f+p,b+y);if(l[x]){let t=i(e,f,b,p,y);for(let e=0;e<3;e++)h[n*3+e]+=_(t?t[e]:u[x*3+e]-u[S+e]);continue}m[n*4+r]=d[x];let C=t[2*x],w=t[2*x+1];if(C===p&&w===y)continue;let T=v(a+p,o+y),E=v(a+C,o+w),D=v(f+C,b+w);for(let e=0;e<3;e++)h[n*3+e]-=_(.5*(u[S+e]-u[D+e]+u[T+e]-u[E+e]))}}let y=new Float32Array(s*c*3),b=new Float32Array(p);for(let e=0;e<3;e++){if(n){let{canvas:t,gains:r}=n;for(let n=0;n<p;n++){let i=Math.min(t.w-1,f[n]%s>>1),a=Math.min(t.h-1,Math.floor(f[n]/s)>>1);b[n]=r[(a*t.w+i)*3+e]}}let t=new Float32Array(p);for(let n=0;n<p;n++)t[n]=h[n*3+e];o(m,g,t,b,r);for(let t=0;t<p;t++)y[f[t]*3+e]=b[t];b.fill(0)}return y}let r=[0,0,0];function i(e,n,i,a,o){let{w:s,h:c,rgb:l,known:u}=e,d=[0,0,0,0,0,0],f=0;for(let e=Math.max(0,i-3,-o);e<=Math.min(c-1,i+3,c-1-o);e++)for(let t=Math.max(0,n-3,-a);t<=Math.min(s-1,n+3,s-1-a);t++){let n=e*s+t,r=(e+o)*s+t+a;if(u[n]&&u[r]){f++;for(let e=0;e<3;e++)d[e]+=l[n*3+e]**2,d[3+e]+=l[r*3+e]**2}}if(f===0)return null;for(let e=0;e<3;e++)r[e]=Math.log((d[e]/f+t)/(d[3+e]/f+t));return r}function a(e){let{w:n,h:r,rgb:i,known:a}=e,o=(n+1)*4,s=new Float64Array(o*(r+1));for(let e=0;e<r;e++)for(let t=0;t<n;t++){let r=e*n+t,c=(e+1)*o+(t+1)*4;for(let e=0;e<4;e++){let t=a[r]?e<3?i[r*3+e]**2:1:0;s[c+e]=t+s[c-4+e]+s[c-o+e]-s[c-o-4+e]}}let c=new Float32Array(n*r*3);for(let e=0;e<r;e++){let i=Math.max(0,e-3)*o,a=Math.min(r,e+3+1)*o;for(let r=0;r<n;r++){let o=Math.max(0,r-3)*4,l=Math.min(n,r+3+1)*4,u=e=>s[a+l+e]-s[i+l+e]-s[a+o+e]+s[i+o+e],d=u(3);if(!(d<.5))for(let i=0;i<3;i++)c[(e*n+r)*3+i]=Math.log(Math.max(0,u(i)/d)+t)}}return c}function o(e,t,n,r,i){let a=r.length,o=(n,r)=>{let i=t[r]*n[r];for(let t=r*4;t<r*4+4;t++)e[t]>=0&&(i-=n[e[t]]);return i},s=new Float32Array(a),c=new Float32Array(a),l=new Float32Array(a),u=0;for(let e=0;e<a;e++)s[e]=n[e]-o(r,e),c[e]=s[e]/t[e],u+=s[e]*c[e];for(let e=0;e<i&&u>1e-7;e++){let e=0;for(let t=0;t<a;t++)l[t]=o(c,t),e+=l[t]*c[t];let n=u/e,i=0;for(let e=0;e<a;e++)r[e]+=n*c[e],s[e]-=n*l[e],i+=s[e]*s[e]/t[e];let d=i/u;u=i;for(let e=0;e<a;e++)c[e]=s[e]/t[e]+d*c[e]}}let s=1e-5;var c=class{to;next;cap;first;level;at;queue;path;edges=0;nodes=0;constructor(e,t){this.to=new Int32Array(t*2),this.next=new Int32Array(t*2),this.cap=new Float32Array(t*2),this.first=new Int32Array(e),this.level=new Int32Array(e),this.at=new Int32Array(e),this.queue=new Int32Array(e),this.path=new Int32Array(e)}reset(e){this.nodes=e,this.edges=0,this.first.fill(-1,0,e)}edge(e,t,n,r){let i=this.edges;this.to[i]=t,this.next[i]=this.first[e],this.cap[i]=n,this.first[e]=i,this.to[i+1]=e,this.next[i+1]=this.first[t],this.cap[i+1]=r,this.first[t]=i+1,this.edges+=2}cut(e,t){let{to:n,next:r,cap:i,level:a,at:o,path:c}=this;for(;this.spread(e,t);){o.set(this.first.subarray(0,this.nodes));let l=0,u=e;for(;;){if(u===t){let e=0;for(let t=1;t<l;t++)i[c[t]]<i[c[e]]&&(e=t);let t=i[c[e]];for(let e=0;e<l;e++)i[c[e]]-=t,i[c[e]^1]+=t;u=n[c[e]^1],l=e}let d=o[u];for(;d!==-1&&!(i[d]>s&&a[n[d]]===a[u]+1);)d=r[d];if(o[u]=d,d!==-1)c[l++]=d,u=n[d];else if(u===e)break;else a[u]=-1,u=n[c[--l]^1]}}return e=>a[e]>=0}spread(e,t){let{to:n,next:r,cap:i,level:a,queue:o}=this;a.fill(-1,0,this.nodes),a[e]=0,o[0]=e;for(let e=0,c=1;e<c;e++){let l=o[e];for(let e=this.first[l];e!==-1;e=r[e]){let r=n[e];if(!(i[e]<=s||a[r]>=0)){if(a[r]=a[l]+1,r===t)return!0;o[c++]=r}}}return!1}};function l(e,t,n,r){let{w:i,h:a}=e,o=e=>Math.ceil(e/r)*r,s=o(i+t.l+t.r),c=o(a+t.t+t.b),l=new Float32Array(s*c*3),d=new Uint8Array(s*c),f=1/u(e,n),p=e=>e>0?2:0;for(let r=p(t.t);r<a-p(t.b);r++)for(let a=p(t.l);a<i-p(t.r);a++){let o=r*i+a;if(n?.[o])continue;let c=(r+t.t)*s+a+t.l;d[c]=1;for(let t=0;t<3;t++)l[c*3+t]=Math.min(1.6,Math.sqrt(Math.max(0,e.rgb[o*3+t])*f))}return{w:s,h:c,photo:{x:t.l,y:t.t,w:i,h:a},rgb:l,known:d}}function u(e,t){let n=[],r=Math.max(1,Math.floor(e.w*e.h/2e4));for(let i=0;i<e.w*e.h;i+=r)t?.[i]||n.push(Math.max(e.rgb[i*3],e.rgb[i*3+1],e.rgb[i*3+2]));n.sort((e,t)=>e-t);let i=n[Math.floor(n.length*.95)]??1;return i>1e-4?i/.9:1}function d(e){let t=e.w>>1,n=e.h>>1,r=new Float32Array(t*n*3),i=new Uint8Array(t*n);for(let a=0;a<n;a++)for(let n=0;n<t;n++){let o=a*t+n,s=0;for(let t=0;t<4;t++){let i=(2*a+(t>>1))*e.w+2*n+(t&1);if(e.known[i]){s++;for(let t=0;t<3;t++)r[o*3+t]+=e.rgb[i*3+t]}}i[o]=+(s===4);for(let e=0;e<3;e++)r[o*3+e]/=Math.max(1,s)}let{x:a,y:o,w:s,h:c}=e.photo;return{w:t,h:n,photo:{x:a>>1,y:o>>1,w:s>>1,h:c>>1},rgb:r,known:i}}function f(e){let t=e*2654435761>>>0;return()=>{t=t+1831565813|0;let e=Math.imul(t^t>>>15,1|t);return e=e+Math.imul(e^e>>>7,61|e)^e,((e^e>>>14)>>>0)/4294967296}}function p(e,t,n){let r=e[t*3]-e[n*3],i=e[t*3+1]-e[n*3+1],a=e[t*3+2]-e[n*3+2];return Math.sqrt(r*r+i*i+a*a)}let m=.25,h=.006,g=1e6;function _(e,t,n){let{w:r,h:i,rgb:a,known:o}=e,s=new Int16Array(r*i*2),l=new Int32Array(r*i).fill(-1),u=[];for(let e=0;e<r*i;e++)o[e]||(l[e]=u.length,u.push(e));let d=u.length,f=t.length;if(d===0||f===0)return s;let _=(e,n)=>{let a=e%r+t[n].x,s=Math.floor(e/r)+t[n].y;return a<0||s<0||a>=r||s>=i?-1:o[s*r+a]?s*r+a:-1},y=v(e,u,t,_,t.map(()=>n?1+.8*n():1)),b=new Int32Array(d);for(let e=0;e<d;e++){let t=0;for(let n=1;n<f;n++)y[e*f+n]<y[e*f+t]&&(t=n);b[e]=t}let x=(e,t,n)=>{let r=_(e,t),i=_(e,n);return r<0||i<0?m:p(a,r,i)},S=(e,t,n,r)=>n===r?0:h+x(u[e],n,r)+x(u[t],n,r),C=new c(d+2,d*3+2),w=new Int32Array(d),T=new Float32Array(d),E=new Float32Array(d);for(let e=0;e<2;e++){let e=!1;for(let t=0;t<f;t++){let n=0;for(let e=0;e<d;e++)w[e]=b[e]!==t&&y[e*f+t]<g?n++:-1;if(n===0)continue;let a=n,o=n+1;C.reset(n+2),T.fill(0,0,n),E.fill(0,0,n);for(let e=0;e<d;e++)w[e]<0||(T[w[e]]+=y[e*f+t],E[w[e]]+=y[e*f+b[e]]);let s=(e,n)=>{let r=w[e],i=w[n];if(r<0&&i<0)return;let a=S(e,n,b[e],b[n]);if(i<0){T[r]+=S(e,n,t,b[n]),E[r]+=a;return}if(r<0){T[i]+=S(e,n,b[e],t),E[i]+=a;return}let o=S(e,n,t,b[n]),s=S(e,n,b[e],t);o>a?T[r]+=o-a:E[r]+=a-o,E[i]+=o;let c=o+s-a;c>0&&C.edge(r,i,0,c)};for(let e=0;e<d;e++){let t=u[e];(t+1)%r!==0&&l[t+1]>=0&&s(e,l[t+1]),t+r<r*i&&l[t+r]>=0&&s(e,l[t+r])}for(let e=0;e<n;e++){let t=E[e]-T[e];t>0?C.edge(a,e,t,0):t<0&&C.edge(e,o,-t,0)}let c=C.cut(a,o);for(let n=0;n<d;n++)w[n]<0||!c(w[n])||(b[n]=t,e=!0)}if(!e)break}for(let e=0;e<d;e++)s[u[e]*2]=t[b[e]].x,s[u[e]*2+1]=t[b[e]].y;return s}function v(e,t,n,r,i){let{w:a,h:o,rgb:s,known:c}=e,l=new Float32Array(t.length*n.length),u=[];return t.forEach((e,t)=>{let d=e%a,f=Math.floor(e/a);u.length=0;for(let e=Math.max(0,f-3);e<=Math.min(o-1,f+3);e++)for(let t=Math.max(0,d-3);t<=Math.min(a-1,d+3);t++)c[e*a+t]&&u.push(e*a+t);for(let a=0;a<n.length;a++){let o=t*n.length+a;if(r(e,a)<0){l[o]=g;continue}if(u.length===0){l[o]=(i[a]-1)*h;continue}let c=0,d=0;for(let e of u){let t=r(e,a);t<0||(c+=p(s,e,t),d++)}l[o]=3*i[a]*(d>0?c/d:m)}}),l}let y=[[1,0],[-1,0],[0,1],[0,-1]],b=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,-1],[1,-1],[-1,1]];function x(e,t,n){let r=new Int16Array(n.w*n.h*2);for(let i=0;i<n.h;i++)for(let a=0;a<n.w;a++){let o=i*n.w+a;if(n.known[o])continue;let s=Math.min(t.h-1,i>>1)*t.w+Math.min(t.w-1,a>>1);r[2*o]=2*e[2*s],r[2*o+1]=2*e[2*s+1]}return r}let S=(e,t,n)=>t>=0&&n>=0&&t<e.w&&n<e.h&&e.known[n*e.w+t]?n*e.w+t:-1,C=(e,t,n)=>t<0||n<0?m:p(e.rgb,t,n);function w(e,t){let{w:n,h:r,known:i}=e,a=new Int32Array(n*r).fill(-1),o=[];for(let e=0;e<n*r;e++){if(i[e]||a[e]>=0)continue;let s=[e];a[e]=o.length;for(let e=0;e<s.length;e++){let c=s[e],l=c%n,u=Math.floor(c/n);for(let[e,d]of y){let f=c+d*n+e;l+e<0||u+d<0||l+e>=n||u+d>=r||i[f]||a[f]>=0||t[2*f]===t[2*c]&&t[2*f+1]===t[2*c+1]&&(a[f]=o.length,s.push(f))}}o.push(s)}o.forEach((n,r)=>T(e,t,a,n,r)),E(e,t)}function T(e,t,n,r,i){let{w:a,h:o,known:s}=e,c=[];for(let e of r){let r=e%a,l=Math.floor(e/a);for(let[e,u]of y)for(let d=1;d<=2;d++){let f=r+e*d,p=l+u*d;if(f<0||p<0||f>=a||p>=o)break;let m=p*a+f;if(s[m])c.push({x:f,y:p,sx:0,sy:0,weight:3});else if(n[m]!==i){d===1&&(c.push({x:f,y:p,sx:t[2*m],sy:t[2*m+1],weight:1}),c.push({x:r,y:l,sx:t[2*m],sy:t[2*m+1],weight:1}));break}}}if(c.length===0)return;let l=t[2*r[0]],u=t[2*r[0]+1],d=b[0],f=1/0;for(let t of b){let n=0;for(let r of c)n+=r.weight*C(e,S(e,r.x+l+t[0],r.y+u+t[1]),S(e,r.x+r.sx,r.y+r.sy));if(n<f&&(t[0]!==0||t[1]!==0))for(let i of r)S(e,i%a+l+t[0],Math.floor(i/a)+u+t[1])<0&&(n+=.8);n<f-1e-6&&(f=n,d=t)}if(d[0]!==0||d[1]!==0)for(let e of r)t[2*e]+=d[0],t[2*e+1]+=d[1]}function E(e,t){let{w:n,h:r,known:i,photo:a}=e;for(let o=0;o<n*r;o++){if(i[o])continue;let r=o%n,s=Math.floor(o/n);if(S(e,r+t[2*o],s+t[2*o+1])>=0)continue;let c=D(e,Math.min(a.x+a.w-1,Math.max(a.x,r+t[2*o])),Math.min(a.y+a.h-1,Math.max(a.y,s+t[2*o+1])));t[2*o]=c.x-r,t[2*o+1]=c.y-s}}function D(e,t,n){let r=e.photo.x+e.photo.w/2,i=e.photo.y+e.photo.h/2,a=Math.ceil(Math.max(Math.abs(r-t),Math.abs(i-n)));for(let o=0;o<=a;o++){let s={x:Math.round(t+(r-t)*o/Math.max(1,a)),y:Math.round(n+(i-n)*o/Math.max(1,a))};if(S(e,s.x,s.y)>=0)return s}return{x:t,y:n}}function O(e,t){let{w:n,h:r,known:i}=e,a=(a,o,s,c)=>{let l=S(e,a+s,o+c);if(l<0)return 1/0;let u=0;for(let[d,f]of y){let p=a+d,m=o+f;if(p<0||m<0||p>=n||m>=r)continue;let h=m*n+p;if(i[h]){u+=2*C(e,h,S(e,p+s,m+c));continue}let g=t[2*h],_=t[2*h+1];(g!==s||_!==c)&&(u+=.008+C(e,l,S(e,a+g,o+_))+C(e,S(e,p+s,m+c),S(e,p+g,m+_)))}return u};for(let e=0;e<6;e++){let o=e%2==1,s=!1;for(let e=0;e<n*r;e++){let c=o?n*r-1-e:e;if(i[c])continue;let l=c%n,u=Math.floor(c/n),d=-1;for(let[e,o]of y){if(l+e<0||u+o<0||l+e>=n||u+o>=r)continue;let f=c+o*n+e;if(i[f]||t[2*f]===t[2*c]&&t[2*f+1]===t[2*c+1])continue;d<0&&(d=a(l,u,t[2*c],t[2*c+1]));let p=a(l,u,t[2*f],t[2*f+1]);p>=d-1e-6||(d=p,t[2*c]=t[2*f],t[2*c+1]=t[2*f+1],s=!0)}}if(!s)return}}function k(e,t,n,r){let{w:i,rgb:a,known:o}=e,s=e.photo.x+2,c=e.photo.y+2,l=e.photo.x+e.photo.w-2-1,u=e.photo.y+e.photo.h-2-1,d={x:new Int16Array(i*e.h),y:new Int16Array(i*e.h),cost:new Float32Array(i*e.h).fill(1/0)},f=(e,t,n,r,o)=>{let s=0;for(let c=-2;c<=2;c++){let l=((t+c)*i+e-2)*3,u=((t+r+c)*i+e+n-2)*3;for(let e=0;e<15;e++){let t=a[l+e]-a[u+e];s+=t*t}if(s>=o)return s}return s},p=(e,n,r,a,p)=>{if(a*a+p*p<t*t||n+a<s||n+a>l||r+p<c||r+p>u||!o[e+p*i+a])return;let m=f(n,r,a,p,d.cost[e]);m>=d.cost[e]||(d.cost[e]=m,d.x[e]=a,d.y[e]=p)},m=l-s+1,h=u-c+1;for(let e=0;e<6;e++){let t=e%2==0?1:-1;for(let a=0;a<h;a++)for(let f=0;f<m;f++){let g=t>0?s+f:l-f,_=t>0?c+a:u-a,v=_*i+g;if(o[v]&&n(g,_)){if(e===0)for(let e=0;e<4;e++)p(v,g,_,s+Math.floor(r()*m)-g,c+Math.floor(r()*h)-_);for(let e of[v-t,v-t*i])d.cost[e]<1/0&&p(v,g,_,d.x[e],d.y[e]);for(let e=Math.max(m,h);e>=1;e>>=1)p(v,g,_,d.x[v]+Math.round((r()*2-1)*e),d.y[v]+Math.round((r()*2-1)*e))}}}return d}function A(e){let t=[];for(let n=0;n<e.length;n+=7)e[n]<1/0&&t.push(e[n]);return t.sort((e,t)=>e-t),Math.max(1e-5,t[t.length>>1]??1e-5)}function j(e,t){let{photo:n}=e,r={l:n.x,t:n.y,r:e.w-n.x-n.w,b:e.h-n.y-n.h},i=Math.max(r.l,r.t,r.r,r.b,8)*2+16,a={l:e=>e<n.x+i,r:e=>e>=n.x+n.w-i,t:e=>e<n.y+i,b:e=>e>=n.y+n.h-i},o=k(e,Math.max(n.w,n.h)*.0625,(e,t)=>a.l(e)||a.r(e)||a.t(t)||a.b(t),t),s=A(o.cost),c=[{at:e=>a.l(e),inward:e=>e>=r.l/2,peaks:16},{at:e=>a.r(e),inward:e=>-e>=r.r/2,peaks:16},{at:(e,t)=>a.t(t),inward:(e,t)=>t>=r.t/2,peaks:16},{at:(e,t)=>a.b(t),inward:(e,t)=>-t>=r.b/2,peaks:16}];for(let[e,t]of[[0,2],[0,3],[1,2],[1,3]]){let n=c[e],r=c[t];c.push({at:(e,t)=>n.at(e,t)&&r.at(e,t),inward:(e,t)=>n.inward(e,t)&&r.inward(e,t),peaks:8})}let l=[],u=e=>{(e.x!==0||e.y!==0)&&!l.some(t=>t.x===e.x&&t.y===e.y)&&l.push(e)};for(let t of c)for(let n of M(e,o,s,t))u(n);let d=[0,r.l+2,-(r.r+2)],f=[0,r.t+2,-(r.b+2)];for(let e of d)for(let t of f)u({x:e,y:t}),u({x:Math.round(e*1.7),y:Math.round(t*1.7)});return l}function M(e,t,n,r){let i=e.photo.w,a=e.photo.h,o=2*i+1,s=2*a+1,c=new Float32Array(o*s);for(let s=e.photo.y;s<e.photo.y+a;s++)for(let l=e.photo.x;l<e.photo.x+i;l++){let u=s*e.w+l;if(t.cost[u]===1/0||!r.at(l,s))continue;let d=Math.exp(-t.cost[u]/(2*n));for(let e of[1,-1]){let n=e*t.x[u],s=e*t.y[u];r.inward(n,s)&&(c[(s+a)*o+n+i]+=d)}}let l=new Float32Array(c.length),u=[];for(let e=1;e<s-1;e++)for(let t=1;t<o-1;t++){let n=e*o+t;c[n]!==0&&(u.push(n),l[n]=c[n]+.7*(c[n-1]+c[n+1]+c[n-o]+c[n+o])+.5*(c[n-o-1]+c[n-o+1]+c[n+o-1]+c[n+o+1]))}u.sort((e,t)=>l[t]-l[e]||e-t);let d=[];for(let e of u){if(d.length===r.peaks)break;let t={x:e%o-i,y:Math.floor(e/o)-a};d.some(e=>Math.abs(e.x-t.x)<=3&&Math.abs(e.y-t.y)<=3)||d.push(t)}return d}let N=[50,80,240];function P({w:e,h:t},n,r){if(!n)return r;let i=r??new Uint8Array(e*t);for(let r=0;r<t;r++){let a=Math.floor(r*n.h/t)*n.w;for(let t=0;t<e;t++)n.cells[a+Math.floor(t*n.w/e)]&&(i[r*e+t]=1)}return i}function F({picture:t,margins:r,hidden:i,borders:a,variation:o}){let s=P(t,i,a?e(t):null);if(!s&&r.l+r.t+r.r+r.b===0)return null;let c=[l(t,r,s,4)];for(let e=0;e<2;e++)c.push(d(c[e]));let u=c[2],p=f(o+1),m=_(u,j(u,p),o>0?p:null);w(u,m),O(u,m);let h=n(u,m,null,N[2]);for(let e=1;e>=0;e--){let t=c[e];m=x(m,c[e+1],t),w(t,m),O(t,m),w(t,m),h=n(t,m,{canvas:c[e+1],gains:h},N[e])}let{w:g,h:v,photo:y,known:b}=c[0];return{w:g,h:v,photo:y,known:b,field:m,gains:h}}let I=(e,t=[])=>postMessage(e,{transfer:t});onmessage=({data:{id:e,request:t}})=>{try{let n=F(t);I({id:e,fill:n},n?[n.known.buffer,n.field.buffer,n.gains.buffer]:[])}catch(t){I({id:e,error:t instanceof Error?t.message:String(t)})}}})();\n//# sourceMappingURL=fill-worker-BWIjDTgu.js.map", de = typeof self < "u" && self.Blob && new Blob(["(self.URL || self.webkitURL).revokeObjectURL(self.location.href);", ue], { type: "text/javascript;charset=utf-8" });
function fe(e) {
	let t;
	try {
		if (t = de && (self.URL || self.webkitURL).createObjectURL(de), !t) throw "";
		let n = new Worker(t, { name: e?.name });
		return n.addEventListener("error", () => {
			(self.URL || self.webkitURL).revokeObjectURL(t);
		}), n;
	} catch {
		return new Worker("data:text/javascript;charset=utf-8," + encodeURIComponent(ue), { name: e?.name });
	}
}
//#endregion
//#region src/fill/borders.ts
var pe = 2e-4, me = .995, he = 5e-4, ge = 3;
function _e(e) {
	let { w: t, h: n, rgb: r } = e, i = (e, t) => t(r[e * 3]) && t(r[e * 3 + 1]) && t(r[e * 3 + 2]), a = new Uint8Array(t * n), o = !1;
	for (let e of [(e) => e <= pe, (e) => e >= me]) {
		let r = new Uint8Array(t * n);
		for (let s = 0; s < 2 * (t + n); s++) {
			let c = s < t ? s : s < 2 * t ? (n - 1) * t + s - t : s < 2 * t + n ? (s - 2 * t) * t : (s - 2 * t - n) * t + t - 1;
			if (r[c] || !i(c, e)) continue;
			let l = [c];
			r[c] = 1;
			for (let a = 0; a < l.length; a++) {
				let o = l[a], s = o % t;
				for (let a of [
					s > 0 ? o - 1 : -1,
					s < t - 1 ? o + 1 : -1,
					o - t,
					o + t
				]) a < 0 || a >= t * n || r[a] || !i(a, e) || (r[a] = 1, l.push(a));
			}
			if (!(l.length < t * n * he)) {
				for (let e of l) a[e] = 1;
				o = !0;
			}
		}
	}
	if (!o || a.every((e) => e === 1)) return null;
	for (let e = 0; e < ge; e++) {
		let e = a.slice();
		for (let r = 0; r < n; r++) for (let i = 0; i < t; i++) if (e[r * t + i]) for (let e = Math.max(0, r - 1); e <= Math.min(n - 1, r + 1); e++) for (let n = Math.max(0, i - 1); n <= Math.min(t - 1, i + 1); n++) a[e * t + n] = 1;
	}
	return a;
}
//#endregion
//#region src/fill/gains.ts
var I = 3, L = .004, ve = .7, ye = 2e-4, be = 1e-7;
function xe(e, t, n, r) {
	let { w: i, h: a, known: o } = e, s = we(e), c = new Int32Array(i * a).fill(-1), l = [];
	for (let e = 0; e < i * a; e++) o[e] || (c[e] = l.length, l.push(e));
	let u = l.length, d = new Int32Array(u * 4).fill(-1), f = new Float32Array(u * 3), p = new Float32Array(u).fill(ye), m = (e) => Math.min(ve, Math.max(-.7, e)), h = (t, n) => {
		let { photo: r } = e, a = Math.min(r.x + r.w - 1, Math.max(r.x, t));
		return (Math.min(r.y + r.h - 1, Math.max(r.y, n)) * i + a) * 3;
	};
	for (let n = 0; n < u; n++) {
		let r = l[n], u = r % i, g = Math.floor(r / i), _ = t[2 * r], v = t[2 * r + 1];
		for (let r = 0; r < 4; r++) {
			let l = u + (r === 0 ? 1 : r === 1 ? -1 : 0), y = g + (r === 2 ? 1 : r === 3 ? -1 : 0);
			if (l < 0 || y < 0 || l >= i || y >= a) continue;
			let b = y * i + l;
			p[n] += 1;
			let ee = h(l + _, y + v);
			if (o[b]) {
				let t = Ce(e, l, y, _, v);
				for (let e = 0; e < 3; e++) f[n * 3 + e] += m(t ? t[e] : s[b * 3 + e] - s[ee + e]);
				continue;
			}
			d[n * 4 + r] = c[b];
			let x = t[2 * b], S = t[2 * b + 1];
			if (x === _ && S === v) continue;
			let C = h(u + _, g + v), te = h(u + x, g + S), ne = h(l + x, y + S);
			for (let e = 0; e < 3; e++) f[n * 3 + e] -= m(.5 * (s[ee + e] - s[ne + e] + s[C + e] - s[te + e]));
		}
	}
	let g = new Float32Array(i * a * 3), _ = new Float32Array(u);
	for (let e = 0; e < 3; e++) {
		if (n) {
			let { canvas: t, gains: r } = n;
			for (let n = 0; n < u; n++) {
				let a = Math.min(t.w - 1, l[n] % i >> 1), o = Math.min(t.h - 1, Math.floor(l[n] / i) >> 1);
				_[n] = r[(o * t.w + a) * 3 + e];
			}
		}
		let t = new Float32Array(u);
		for (let n = 0; n < u; n++) t[n] = f[n * 3 + e];
		Te(d, p, t, _, r);
		for (let t = 0; t < u; t++) g[l[t] * 3 + e] = _[t];
		_.fill(0);
	}
	return g;
}
var Se = [
	0,
	0,
	0
];
function Ce(e, t, n, r, i) {
	let { w: a, h: o, rgb: s, known: c } = e, l = [
		0,
		0,
		0,
		0,
		0,
		0
	], u = 0;
	for (let e = Math.max(0, n - I, -i); e <= Math.min(o - 1, n + I, o - 1 - i); e++) for (let n = Math.max(0, t - I, -r); n <= Math.min(a - 1, t + I, a - 1 - r); n++) {
		let t = e * a + n, o = (e + i) * a + n + r;
		if (c[t] && c[o]) {
			u++;
			for (let e = 0; e < 3; e++) l[e] += s[t * 3 + e] ** 2, l[3 + e] += s[o * 3 + e] ** 2;
		}
	}
	if (u === 0) return null;
	for (let e = 0; e < 3; e++) Se[e] = Math.log((l[e] / u + L) / (l[3 + e] / u + L));
	return Se;
}
function we(e) {
	let { w: t, h: n, rgb: r, known: i } = e, a = (t + 1) * 4, o = new Float64Array(a * (n + 1));
	for (let e = 0; e < n; e++) for (let n = 0; n < t; n++) {
		let s = e * t + n, c = (e + 1) * a + (n + 1) * 4;
		for (let e = 0; e < 4; e++) {
			let t = i[s] ? e < 3 ? r[s * 3 + e] ** 2 : 1 : 0;
			o[c + e] = t + o[c - 4 + e] + o[c - a + e] - o[c - a - 4 + e];
		}
	}
	let s = new Float32Array(t * n * 3);
	for (let e = 0; e < n; e++) {
		let r = Math.max(0, e - I) * a, i = Math.min(n, e + I + 1) * a;
		for (let n = 0; n < t; n++) {
			let a = Math.max(0, n - I) * 4, c = Math.min(t, n + I + 1) * 4, l = (e) => o[i + c + e] - o[r + c + e] - o[i + a + e] + o[r + a + e], u = l(3);
			if (!(u < .5)) for (let r = 0; r < 3; r++) s[(e * t + n) * 3 + r] = Math.log(Math.max(0, l(r) / u) + L);
		}
	}
	return s;
}
function Te(e, t, n, r, i) {
	let a = r.length, o = (n, r) => {
		let i = t[r] * n[r];
		for (let t = r * 4; t < r * 4 + 4; t++) e[t] >= 0 && (i -= n[e[t]]);
		return i;
	}, s = new Float32Array(a), c = new Float32Array(a), l = new Float32Array(a), u = 0;
	for (let e = 0; e < a; e++) s[e] = n[e] - o(r, e), c[e] = s[e] / t[e], u += s[e] * c[e];
	for (let e = 0; e < i && u > be; e++) {
		let e = 0;
		for (let t = 0; t < a; t++) l[t] = o(c, t), e += l[t] * c[t];
		let n = u / e, i = 0;
		for (let e = 0; e < a; e++) r[e] += n * c[e], s[e] -= n * l[e], i += s[e] * s[e] / t[e];
		let d = i / u;
		u = i;
		for (let e = 0; e < a; e++) c[e] = s[e] / t[e] + d * c[e];
	}
}
//#endregion
//#region src/fill/flow.ts
var Ee = 1e-5, De = class {
	to;
	next;
	cap;
	first;
	level;
	at;
	queue;
	path;
	edges = 0;
	nodes = 0;
	constructor(e, t) {
		this.to = new Int32Array(t * 2), this.next = new Int32Array(t * 2), this.cap = new Float32Array(t * 2), this.first = new Int32Array(e), this.level = new Int32Array(e), this.at = new Int32Array(e), this.queue = new Int32Array(e), this.path = new Int32Array(e);
	}
	reset(e) {
		this.nodes = e, this.edges = 0, this.first.fill(-1, 0, e);
	}
	edge(e, t, n, r) {
		let i = this.edges;
		this.to[i] = t, this.next[i] = this.first[e], this.cap[i] = n, this.first[e] = i, this.to[i + 1] = e, this.next[i + 1] = this.first[t], this.cap[i + 1] = r, this.first[t] = i + 1, this.edges += 2;
	}
	cut(e, t) {
		let { to: n, next: r, cap: i, level: a, at: o, path: s } = this;
		for (; this.spread(e, t);) {
			o.set(this.first.subarray(0, this.nodes));
			let c = 0, l = e;
			for (;;) {
				if (l === t) {
					let e = 0;
					for (let t = 1; t < c; t++) i[s[t]] < i[s[e]] && (e = t);
					let t = i[s[e]];
					for (let e = 0; e < c; e++) i[s[e]] -= t, i[s[e] ^ 1] += t;
					l = n[s[e] ^ 1], c = e;
				}
				let u = o[l];
				for (; u !== -1 && !(i[u] > Ee && a[n[u]] === a[l] + 1);) u = r[u];
				if (o[l] = u, u !== -1) s[c++] = u, l = n[u];
				else if (l === e) break;
				else a[l] = -1, l = n[s[--c] ^ 1];
			}
		}
		return (e) => a[e] >= 0;
	}
	spread(e, t) {
		let { to: n, next: r, cap: i, level: a, queue: o } = this;
		a.fill(-1, 0, this.nodes), a[e] = 0, o[0] = e;
		for (let e = 0, s = 1; e < s; e++) {
			let c = o[e];
			for (let e = this.first[c]; e !== -1; e = r[e]) {
				let r = n[e];
				if (!(i[e] <= Ee || a[r] >= 0)) {
					if (a[r] = a[c] + 1, r === t) return !0;
					o[s++] = r;
				}
			}
		}
		return !1;
	}
}, Oe = .9, ke = .95, Ae = 1.6;
function je(e, t, n, r) {
	let { w: i, h: a } = e, o = (e) => Math.ceil(e / r) * r, s = o(i + t.l + t.r), c = o(a + t.t + t.b), l = new Float32Array(s * c * 3), u = new Uint8Array(s * c), d = 1 / Me(e, n), f = (e) => e > 0 ? 2 : 0;
	for (let r = f(t.t); r < a - f(t.b); r++) for (let a = f(t.l); a < i - f(t.r); a++) {
		let o = r * i + a;
		if (n?.[o]) continue;
		let c = (r + t.t) * s + a + t.l;
		u[c] = 1;
		for (let t = 0; t < 3; t++) l[c * 3 + t] = Math.min(Ae, Math.sqrt(Math.max(0, e.rgb[o * 3 + t]) * d));
	}
	return {
		w: s,
		h: c,
		photo: {
			x: t.l,
			y: t.t,
			w: i,
			h: a
		},
		rgb: l,
		known: u
	};
}
function Me(e, t) {
	let n = [], r = Math.max(1, Math.floor(e.w * e.h / 2e4));
	for (let i = 0; i < e.w * e.h; i += r) t?.[i] || n.push(Math.max(e.rgb[i * 3], e.rgb[i * 3 + 1], e.rgb[i * 3 + 2]));
	n.sort((e, t) => e - t);
	let i = n[Math.floor(n.length * ke)] ?? 1;
	return i > 1e-4 ? i / Oe : 1;
}
function Ne(e) {
	let t = e.w >> 1, n = e.h >> 1, r = new Float32Array(t * n * 3), i = new Uint8Array(t * n);
	for (let a = 0; a < n; a++) for (let n = 0; n < t; n++) {
		let o = a * t + n, s = 0;
		for (let t = 0; t < 4; t++) {
			let i = (2 * a + (t >> 1)) * e.w + 2 * n + (t & 1);
			if (e.known[i]) {
				s++;
				for (let t = 0; t < 3; t++) r[o * 3 + t] += e.rgb[i * 3 + t];
			}
		}
		i[o] = +(s === 4);
		for (let e = 0; e < 3; e++) r[o * 3 + e] /= Math.max(1, s);
	}
	let { x: a, y: o, w: s, h: c } = e.photo;
	return {
		w: t,
		h: n,
		photo: {
			x: a >> 1,
			y: o >> 1,
			w: s >> 1,
			h: c >> 1
		},
		rgb: r,
		known: i
	};
}
function Pe(e) {
	let t = e * 2654435761 >>> 0;
	return () => {
		t = t + 1831565813 | 0;
		let e = Math.imul(t ^ t >>> 15, 1 | t);
		return e = e + Math.imul(e ^ e >>> 7, 61 | e) ^ e, ((e ^ e >>> 14) >>> 0) / 4294967296;
	};
}
function R(e, t, n) {
	let r = e[t * 3] - e[n * 3], i = e[t * 3 + 1] - e[n * 3 + 1], a = e[t * 3 + 2] - e[n * 3 + 2];
	return Math.sqrt(r * r + i * i + a * a);
}
var z = .25, Fe = 3, B = 3, Ie = .006, Le = 2, Re = 1e6, ze = .8;
function Be(e, t, n) {
	let { w: r, h: i, rgb: a, known: o } = e, s = new Int16Array(r * i * 2), c = new Int32Array(r * i).fill(-1), l = [];
	for (let e = 0; e < r * i; e++) o[e] || (c[e] = l.length, l.push(e));
	let u = l.length, d = t.length;
	if (u === 0 || d === 0) return s;
	let f = (e, n) => {
		let a = e % r + t[n].x, s = Math.floor(e / r) + t[n].y;
		return a < 0 || s < 0 || a >= r || s >= i ? -1 : o[s * r + a] ? s * r + a : -1;
	}, p = Ve(e, l, t, f, t.map(() => n ? 1 + ze * n() : 1)), m = new Int32Array(u);
	for (let e = 0; e < u; e++) {
		let t = 0;
		for (let n = 1; n < d; n++) p[e * d + n] < p[e * d + t] && (t = n);
		m[e] = t;
	}
	let h = (e, t, n) => {
		let r = f(e, t), i = f(e, n);
		return r < 0 || i < 0 ? z : R(a, r, i);
	}, g = (e, t, n, r) => n === r ? 0 : Ie + h(l[e], n, r) + h(l[t], n, r), _ = new De(u + 2, u * 3 + 2), v = new Int32Array(u), y = new Float32Array(u), b = new Float32Array(u);
	for (let e = 0; e < Le; e++) {
		let e = !1;
		for (let t = 0; t < d; t++) {
			let n = 0;
			for (let e = 0; e < u; e++) v[e] = m[e] !== t && p[e * d + t] < Re ? n++ : -1;
			if (n === 0) continue;
			let a = n, o = n + 1;
			_.reset(n + 2), y.fill(0, 0, n), b.fill(0, 0, n);
			for (let e = 0; e < u; e++) v[e] < 0 || (y[v[e]] += p[e * d + t], b[v[e]] += p[e * d + m[e]]);
			let s = (e, n) => {
				let r = v[e], i = v[n];
				if (r < 0 && i < 0) return;
				let a = g(e, n, m[e], m[n]);
				if (i < 0) {
					y[r] += g(e, n, t, m[n]), b[r] += a;
					return;
				}
				if (r < 0) {
					y[i] += g(e, n, m[e], t), b[i] += a;
					return;
				}
				let o = g(e, n, t, m[n]), s = g(e, n, m[e], t);
				o > a ? y[r] += o - a : b[r] += a - o, b[i] += o;
				let c = o + s - a;
				c > 0 && _.edge(r, i, 0, c);
			};
			for (let e = 0; e < u; e++) {
				let t = l[e];
				(t + 1) % r !== 0 && c[t + 1] >= 0 && s(e, c[t + 1]), t + r < r * i && c[t + r] >= 0 && s(e, c[t + r]);
			}
			for (let e = 0; e < n; e++) {
				let t = b[e] - y[e];
				t > 0 ? _.edge(a, e, t, 0) : t < 0 && _.edge(e, o, -t, 0);
			}
			let f = _.cut(a, o);
			for (let n = 0; n < u; n++) v[n] < 0 || !f(v[n]) || (m[n] = t, e = !0);
		}
		if (!e) break;
	}
	for (let e = 0; e < u; e++) s[l[e] * 2] = t[m[e]].x, s[l[e] * 2 + 1] = t[m[e]].y;
	return s;
}
function Ve(e, t, n, r, i) {
	let { w: a, h: o, rgb: s, known: c } = e, l = new Float32Array(t.length * n.length), u = [];
	return t.forEach((e, t) => {
		let d = e % a, f = Math.floor(e / a);
		u.length = 0;
		for (let e = Math.max(0, f - B); e <= Math.min(o - 1, f + B); e++) for (let t = Math.max(0, d - B); t <= Math.min(a - 1, d + B); t++) c[e * a + t] && u.push(e * a + t);
		for (let a = 0; a < n.length; a++) {
			let o = t * n.length + a;
			if (r(e, a) < 0) {
				l[o] = Re;
				continue;
			}
			if (u.length === 0) {
				l[o] = (i[a] - 1) * Ie;
				continue;
			}
			let c = 0, d = 0;
			for (let e of u) {
				let t = r(e, a);
				t < 0 || (c += R(s, e, t), d++);
			}
			l[o] = Fe * i[a] * (d > 0 ? c / d : z);
		}
	}), l;
}
//#endregion
//#region src/fill/refine.ts
var V = [
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1]
], He = [
	[0, 0],
	[1, 0],
	[-1, 0],
	[0, 1],
	[0, -1],
	[1, 1],
	[-1, -1],
	[1, -1],
	[-1, 1]
], Ue = 3, We = .008, Ge = .8, Ke = 6;
function qe(e, t, n) {
	let r = new Int16Array(n.w * n.h * 2);
	for (let i = 0; i < n.h; i++) for (let a = 0; a < n.w; a++) {
		let o = i * n.w + a;
		if (n.known[o]) continue;
		let s = Math.min(t.h - 1, i >> 1) * t.w + Math.min(t.w - 1, a >> 1);
		r[2 * o] = 2 * e[2 * s], r[2 * o + 1] = 2 * e[2 * s + 1];
	}
	return r;
}
var H = (e, t, n) => t >= 0 && n >= 0 && t < e.w && n < e.h && e.known[n * e.w + t] ? n * e.w + t : -1, U = (e, t, n) => t < 0 || n < 0 ? z : R(e.rgb, t, n);
function Je(e, t) {
	let { w: n, h: r, known: i } = e, a = new Int32Array(n * r).fill(-1), o = [];
	for (let e = 0; e < n * r; e++) {
		if (i[e] || a[e] >= 0) continue;
		let s = [e];
		a[e] = o.length;
		for (let e = 0; e < s.length; e++) {
			let c = s[e], l = c % n, u = Math.floor(c / n);
			for (let [e, d] of V) {
				let f = c + d * n + e;
				l + e < 0 || u + d < 0 || l + e >= n || u + d >= r || i[f] || a[f] >= 0 || t[2 * f] === t[2 * c] && t[2 * f + 1] === t[2 * c + 1] && (a[f] = o.length, s.push(f));
			}
		}
		o.push(s);
	}
	o.forEach((n, r) => Ye(e, t, a, n, r)), Xe(e, t);
}
function Ye(e, t, n, r, i) {
	let { w: a, h: o, known: s } = e, c = [];
	for (let e of r) {
		let r = e % a, l = Math.floor(e / a);
		for (let [e, u] of V) for (let d = 1; d <= 2; d++) {
			let f = r + e * d, p = l + u * d;
			if (f < 0 || p < 0 || f >= a || p >= o) break;
			let m = p * a + f;
			if (s[m]) c.push({
				x: f,
				y: p,
				sx: 0,
				sy: 0,
				weight: Ue
			});
			else if (n[m] !== i) {
				d === 1 && (c.push({
					x: f,
					y: p,
					sx: t[2 * m],
					sy: t[2 * m + 1],
					weight: 1
				}), c.push({
					x: r,
					y: l,
					sx: t[2 * m],
					sy: t[2 * m + 1],
					weight: 1
				}));
				break;
			}
		}
	}
	if (c.length === 0) return;
	let l = t[2 * r[0]], u = t[2 * r[0] + 1], d = He[0], f = Infinity;
	for (let t of He) {
		let n = 0;
		for (let r of c) n += r.weight * U(e, H(e, r.x + l + t[0], r.y + u + t[1]), H(e, r.x + r.sx, r.y + r.sy));
		if (n < f && (t[0] !== 0 || t[1] !== 0)) for (let i of r) H(e, i % a + l + t[0], Math.floor(i / a) + u + t[1]) < 0 && (n += Ge);
		n < f - 1e-6 && (f = n, d = t);
	}
	if (d[0] !== 0 || d[1] !== 0) for (let e of r) t[2 * e] += d[0], t[2 * e + 1] += d[1];
}
function Xe(e, t) {
	let { w: n, h: r, known: i, photo: a } = e;
	for (let o = 0; o < n * r; o++) {
		if (i[o]) continue;
		let r = o % n, s = Math.floor(o / n);
		if (H(e, r + t[2 * o], s + t[2 * o + 1]) >= 0) continue;
		let c = Ze(e, Math.min(a.x + a.w - 1, Math.max(a.x, r + t[2 * o])), Math.min(a.y + a.h - 1, Math.max(a.y, s + t[2 * o + 1])));
		t[2 * o] = c.x - r, t[2 * o + 1] = c.y - s;
	}
}
function Ze(e, t, n) {
	let r = e.photo.x + e.photo.w / 2, i = e.photo.y + e.photo.h / 2, a = Math.ceil(Math.max(Math.abs(r - t), Math.abs(i - n)));
	for (let o = 0; o <= a; o++) {
		let s = {
			x: Math.round(t + (r - t) * o / Math.max(1, a)),
			y: Math.round(n + (i - n) * o / Math.max(1, a))
		};
		if (H(e, s.x, s.y) >= 0) return s;
	}
	return {
		x: t,
		y: n
	};
}
function Qe(e, t) {
	let { w: n, h: r, known: i } = e, a = (a, o, s, c) => {
		let l = H(e, a + s, o + c);
		if (l < 0) return Infinity;
		let u = 0;
		for (let [d, f] of V) {
			let p = a + d, m = o + f;
			if (p < 0 || m < 0 || p >= n || m >= r) continue;
			let h = m * n + p;
			if (i[h]) {
				u += 2 * U(e, h, H(e, p + s, m + c));
				continue;
			}
			let g = t[2 * h], _ = t[2 * h + 1];
			(g !== s || _ !== c) && (u += We + U(e, l, H(e, a + g, o + _)) + U(e, H(e, p + s, m + c), H(e, p + g, m + _)));
		}
		return u;
	};
	for (let e = 0; e < Ke; e++) {
		let o = e % 2 == 1, s = !1;
		for (let e = 0; e < n * r; e++) {
			let c = o ? n * r - 1 - e : e;
			if (i[c]) continue;
			let l = c % n, u = Math.floor(c / n), d = -1;
			for (let [e, o] of V) {
				if (l + e < 0 || u + o < 0 || l + e >= n || u + o >= r) continue;
				let f = c + o * n + e;
				if (i[f] || t[2 * f] === t[2 * c] && t[2 * f + 1] === t[2 * c + 1]) continue;
				d < 0 && (d = a(l, u, t[2 * c], t[2 * c + 1]));
				let p = a(l, u, t[2 * f], t[2 * f + 1]);
				p >= d - 1e-6 || (d = p, t[2 * c] = t[2 * f], t[2 * c + 1] = t[2 * f + 1], s = !0);
			}
		}
		if (!s) return;
	}
}
//#endregion
//#region src/fill/shifts.ts
var W = 2, $e = 6, et = 1 / 16, G = 16, tt = 8, nt = 3;
function rt(e, t, n, r) {
	let { w: i, rgb: a, known: o } = e, s = e.photo.x + W, c = e.photo.y + W, l = e.photo.x + e.photo.w - W - 1, u = e.photo.y + e.photo.h - W - 1, d = {
		x: new Int16Array(i * e.h),
		y: new Int16Array(i * e.h),
		cost: new Float32Array(i * e.h).fill(Infinity)
	}, f = (e, t, n, r, o) => {
		let s = 0;
		for (let c = -2; c <= W; c++) {
			let l = ((t + c) * i + e - W) * 3, u = ((t + r + c) * i + e + n - W) * 3;
			for (let e = 0; e < 15; e++) {
				let t = a[l + e] - a[u + e];
				s += t * t;
			}
			if (s >= o) return s;
		}
		return s;
	}, p = (e, n, r, a, p) => {
		if (a * a + p * p < t * t || n + a < s || n + a > l || r + p < c || r + p > u || !o[e + p * i + a]) return;
		let m = f(n, r, a, p, d.cost[e]);
		m >= d.cost[e] || (d.cost[e] = m, d.x[e] = a, d.y[e] = p);
	}, m = l - s + 1, h = u - c + 1;
	for (let e = 0; e < $e; e++) {
		let t = e % 2 == 0 ? 1 : -1;
		for (let a = 0; a < h; a++) for (let f = 0; f < m; f++) {
			let g = t > 0 ? s + f : l - f, _ = t > 0 ? c + a : u - a, v = _ * i + g;
			if (o[v] && n(g, _)) {
				if (e === 0) for (let e = 0; e < 4; e++) p(v, g, _, s + Math.floor(r() * m) - g, c + Math.floor(r() * h) - _);
				for (let e of [v - t, v - t * i]) d.cost[e] < Infinity && p(v, g, _, d.x[e], d.y[e]);
				for (let e = Math.max(m, h); e >= 1; e >>= 1) p(v, g, _, d.x[v] + Math.round((r() * 2 - 1) * e), d.y[v] + Math.round((r() * 2 - 1) * e));
			}
		}
	}
	return d;
}
function it(e) {
	let t = [];
	for (let n = 0; n < e.length; n += 7) e[n] < Infinity && t.push(e[n]);
	return t.sort((e, t) => e - t), Math.max(1e-5, t[t.length >> 1] ?? 1e-5);
}
function at(e, t) {
	let { photo: n } = e, r = {
		l: n.x,
		t: n.y,
		r: e.w - n.x - n.w,
		b: e.h - n.y - n.h
	}, i = Math.max(r.l, r.t, r.r, r.b, 8) * 2 + 16, a = {
		l: (e) => e < n.x + i,
		r: (e) => e >= n.x + n.w - i,
		t: (e) => e < n.y + i,
		b: (e) => e >= n.y + n.h - i
	}, o = rt(e, Math.max(n.w, n.h) * et, (e, t) => a.l(e) || a.r(e) || a.t(t) || a.b(t), t), s = it(o.cost), c = [
		{
			at: (e) => a.l(e),
			inward: (e) => e >= r.l / 2,
			peaks: G
		},
		{
			at: (e) => a.r(e),
			inward: (e) => -e >= r.r / 2,
			peaks: G
		},
		{
			at: (e, t) => a.t(t),
			inward: (e, t) => t >= r.t / 2,
			peaks: G
		},
		{
			at: (e, t) => a.b(t),
			inward: (e, t) => -t >= r.b / 2,
			peaks: G
		}
	];
	for (let [e, t] of [
		[0, 2],
		[0, 3],
		[1, 2],
		[1, 3]
	]) {
		let n = c[e], r = c[t];
		c.push({
			at: (e, t) => n.at(e, t) && r.at(e, t),
			inward: (e, t) => n.inward(e, t) && r.inward(e, t),
			peaks: tt
		});
	}
	let l = [], u = (e) => {
		(e.x !== 0 || e.y !== 0) && !l.some((t) => t.x === e.x && t.y === e.y) && l.push(e);
	};
	for (let t of c) for (let n of ot(e, o, s, t)) u(n);
	let d = [
		0,
		r.l + 2,
		-(r.r + 2)
	], f = [
		0,
		r.t + 2,
		-(r.b + 2)
	];
	for (let e of d) for (let t of f) u({
		x: e,
		y: t
	}), u({
		x: Math.round(e * 1.7),
		y: Math.round(t * 1.7)
	});
	return l;
}
function ot(e, t, n, r) {
	let i = e.photo.w, a = e.photo.h, o = 2 * i + 1, s = 2 * a + 1, c = new Float32Array(o * s);
	for (let s = e.photo.y; s < e.photo.y + a; s++) for (let l = e.photo.x; l < e.photo.x + i; l++) {
		let u = s * e.w + l;
		if (t.cost[u] === Infinity || !r.at(l, s)) continue;
		let d = Math.exp(-t.cost[u] / (2 * n));
		for (let e of [1, -1]) {
			let n = e * t.x[u], s = e * t.y[u];
			r.inward(n, s) && (c[(s + a) * o + n + i] += d);
		}
	}
	let l = new Float32Array(c.length), u = [];
	for (let e = 1; e < s - 1; e++) for (let t = 1; t < o - 1; t++) {
		let n = e * o + t;
		c[n] !== 0 && (u.push(n), l[n] = c[n] + .7 * (c[n - 1] + c[n + 1] + c[n - o] + c[n + o]) + .5 * (c[n - o - 1] + c[n - o + 1] + c[n + o - 1] + c[n + o + 1]));
	}
	u.sort((e, t) => l[t] - l[e] || e - t);
	let d = [];
	for (let e of u) {
		if (d.length === r.peaks) break;
		let t = {
			x: e % o - i,
			y: Math.floor(e / o) - a
		};
		d.some((e) => Math.abs(e.x - t.x) <= nt && Math.abs(e.y - t.y) <= nt) || d.push(t);
	}
	return d;
}
var st = [
	50,
	80,
	240
];
function ct({ w: e, h: t }, n, r) {
	if (!n) return r;
	let i = r ?? new Uint8Array(e * t);
	for (let r = 0; r < t; r++) {
		let a = Math.floor(r * n.h / t) * n.w;
		for (let t = 0; t < e; t++) n.cells[a + Math.floor(t * n.w / e)] && (i[r * e + t] = 1);
	}
	return i;
}
function lt({ picture: e, margins: t, hidden: n, borders: r, variation: i }) {
	let a = ct(e, n, r ? _e(e) : null);
	if (!a && t.l + t.t + t.r + t.b === 0) return null;
	let o = [je(e, t, a, 4)];
	for (let e = 0; e < 2; e++) o.push(Ne(o[e]));
	let s = o[2], c = Pe(i + 1), l = Be(s, at(s, c), i > 0 ? c : null);
	Je(s, l), Qe(s, l);
	let u = xe(s, l, null, st[2]);
	for (let e = 1; e >= 0; e--) {
		let t = o[e];
		l = qe(l, o[e + 1], t), Je(t, l), Qe(t, l), Je(t, l), u = xe(t, l, {
			canvas: o[e + 1],
			gains: u
		}, st[e]);
	}
	let { w: d, h: f, photo: p, known: m } = o[0];
	return {
		w: d,
		h: f,
		photo: p,
		known: m,
		field: l,
		gains: u
	};
}
//#endregion
//#region src/runner.ts
var ut = 2e4, dt = () => Math.min(3, Math.max(1, Math.floor((navigator.hardwareConcurrency || 4) / 4))), K = class extends Error {
	constructor() {
		super("No longer needed");
	}
};
function ft(e = dt()) {
	let t = [], n = /* @__PURE__ */ new Map(), r = 1, i, a = (e) => {
		e.terminate(), n.delete(e);
	}, o = () => {
		let e = new fe({ name: "Fill Edges" });
		return e.onmessage = ({ data: t }) => {
			let r = n.get(e);
			n.set(e, null), "error" in t ? r?.reject(Error(t.error)) : r?.resolve(t.fill), s();
		}, e.onerror = (t) => {
			let r = n.get(e);
			a(e), r?.reject(Error(t.message || "The fill stopped")), s();
		}, n.set(e, null), e;
	}, s = () => {
		for (clearTimeout(i);;) {
			let i = t[0];
			if (!i) break;
			if (!i.wanted()) {
				t.shift(), i.reject(new K());
				continue;
			}
			let a = [...n].find(([, e]) => e === null)?.[0] ?? (n.size < e ? o() : null);
			if (!a) return;
			t.shift(), n.set(a, i);
			let s = {
				id: r++,
				request: i.request
			};
			a.postMessage(s, [i.request.picture.rgb.buffer]);
		}
		[...n.values()].every((e) => e === null) && (i = setTimeout(() => [...n.keys()].forEach(a), ut));
	};
	return {
		make: (e, n) => new Promise((r, i) => {
			t.push({
				request: e,
				wanted: n,
				resolve: r,
				reject: i
			}), s();
		}),
		dispose() {
			clearTimeout(i);
			for (let e of [...t.splice(0), ...n.values()]) e?.reject(new K());
			[...n.keys()].forEach(a);
		}
	};
}
function pt() {
	return {
		make: async (e) => lt(e),
		dispose() {}
	};
}
//#endregion
//#region src/textures.ts
var q = 1234, mt = 3;
function ht(e, t = 1) {
	let { w: n, h: r, photo: i, known: a, field: o, gains: s } = e, c = Math.max(n, mt), l = [
		q,
		n,
		r,
		+!!gt(e),
		i.x,
		i.y,
		i.w,
		i.h,
		0,
		0,
		0,
		0
	], u = new Float32Array(c * (r + 1) * 4), d = new Float32Array(c * (r + 1) * 4);
	u.set(l), d.set(l);
	let f = /* @__PURE__ */ new Map();
	for (let e = 0; e < r; e++) for (let t = 0; t < n; t++) {
		let r = e * n + t;
		if (a[r]) continue;
		let i = ((e + 1) * c + t) * 4, l = o[2 * r], p = o[2 * r + 1], m = (p + 4096) * 8192 + l + 4096, h = f.get(m);
		h === void 0 && f.set(m, h = 1 + f.size % 2047), u[i] = l, u[i + 1] = p, u[i + 2] = 1;
		for (let e = 0; e < 3; e++) d[i + e] = s[r * 3 + e];
		d[i + 3] = h;
	}
	let p = (e) => ({
		data: e,
		width: c,
		height: r + 1,
		format: "rgba16f",
		version: t
	});
	return {
		map: p(u),
		gain: p(d)
	};
}
function gt({ w: e, photo: t, known: n }) {
	for (let r = t.y + 2; r < t.y + t.h - 2; r++) for (let i = t.x + 2; i < t.x + t.w - 2; i++) if (!n[r * e + i]) return !0;
	return !1;
}
function _t({ w: e, h: t, log: n }, r = 1) {
	let i = e + 2, a = t + 2, o = new Float32Array(i * a * 4), s = (e, t) => Math.min(t - 1, Math.max(0, e));
	for (let r = 0; r < a; r++) {
		let c = s(r - 1, t);
		for (let l = 0; l < i; l++) {
			let u = s(l - 1, e), d = (r * i + l) * 4, f = (t, r, i) => n[(r * e + t) * 3 + i], p = l === 0 ? 1 : l === i - 1 ? e - 2 : -1, m = r === 0 ? 1 : r === a - 1 ? t - 2 : -1;
			for (let n = 0; n < 3; n++) {
				let r = f(u, c, n);
				o[d + n] = r + (p < 0 ? 0 : r - f(s(p, e), c, n)) + (m < 0 ? 0 : r - f(u, s(m, t), n));
			}
			o[d + 3] = q;
		}
	}
	return {
		data: o,
		width: i,
		height: a,
		format: "rgba16f",
		version: r
	};
}
var vt = 1, yt = 4096;
async function bt(e, t) {
	let n = new Response(new Uint8Array(e)).body;
	if (!n) throw Error("nothing to pack");
	return new Uint8Array(await new Response(n.pipeThrough(t)).arrayBuffer());
}
async function xt(e, t) {
	let { w: n, h: r, photo: i, known: a, field: o, gains: s } = e, c = [];
	for (let e = 0; e < n * r; e++) a[e] || c.push(e);
	let l = c.length, u = new Int16Array(l * 5);
	for (let e = 0; e < 5; e++) {
		let t = 0;
		for (let n = 0; n < l; n++) {
			let r = c[n], i = e < 2 ? o[2 * r + e] : Math.round(s[r * 3 + e - 2] * yt);
			u[e * l + n] = i - t, t = i;
		}
	}
	let d = new Uint8Array(n * r + u.byteLength);
	d.set(a), d.set(new Uint8Array(u.buffer), n * r);
	let f = await bt(d, new CompressionStream("deflate-raw")), p = new TextEncoder().encode(`${JSON.stringify({
		v: vt,
		sig: t,
		w: n,
		h: r,
		photo: i
	})}\n`), m = new Uint8Array(p.length + f.length);
	return m.set(p), m.set(f, p.length), m;
}
async function St(e, t) {
	if (!e) return null;
	try {
		let n = e.indexOf(10), r = JSON.parse(new TextDecoder().decode(e.subarray(0, n)));
		if (r.v !== vt || r.sig !== t) return null;
		let { w: i, h: a, photo: o } = r, s = await bt(e.subarray(n + 1), new DecompressionStream("deflate-raw")), c = s.slice(0, i * a), l = new Int16Array(s.slice(i * a).buffer), u = l.length / 5, d = new Int16Array(i * a * 2), f = new Float32Array(i * a * 3);
		for (let e = 0; e < 5; e++) {
			let t = 0;
			for (let n = 0, r = 0; n < i * a; n++) c[n] || (t = t + l[e * u + r++] << 16 >> 16, e < 2 ? d[2 * n + e] = t : f[n * 3 + e - 2] = t / yt);
		}
		return {
			w: i,
			h: a,
			photo: o,
			known: c,
			field: d,
			gains: f
		};
	} catch {
		return null;
	}
}
//#endregion
//#region src/controller.ts
var J = {
	map: null,
	gain: null,
	light: null
}, Ct = 4, wt = {
	x: 0,
	y: 0,
	width: 1,
	height: 1
}, Y = 640, Tt = 1024, Et = -2, Dt = [
	300,
	700,
	1500,
	3e3,
	5e3
], Ot = "Fill Edges couldn't read this photo to fill it.";
function kt(e) {
	let t = 2166136261;
	for (let n of e) t = Math.imul(t ^ n, 16777619);
	return t >>> 0;
}
var At = class {
	running = /* @__PURE__ */ new Map();
	join(e, t, n) {
		let r = this.running.get(e);
		if (r) return r.askers.push(t), r.result;
		let i = [t], a = n(() => i.some((e) => e())).finally(() => this.running.delete(e));
		return this.running.set(e, {
			result: a,
			askers: i
		}), a;
	}
}, jt = class {
	host;
	runner;
	wait;
	fills = /* @__PURE__ */ new Map();
	making = new At();
	resolving = new At();
	listeners = /* @__PURE__ */ new Set();
	shown = null;
	state = "off";
	version = 0;
	last = Promise.resolve();
	syncing = null;
	syncAgain = !1;
	constructor(e, t, n = (e) => new Promise((t) => setTimeout(t, e))) {
		this.host = e, this.runner = t, this.wait = n;
	}
	dispose() {
		this.runner.dispose(), this.listeners.clear();
	}
	onChange(e) {
		return this.listeners.add(e), () => this.listeners.delete(e);
	}
	status() {
		return this.state;
	}
	setStatus(e) {
		if (this.state !== e) {
			this.state = e;
			for (let e of this.listeners) e();
		}
	}
	provide = async (e, t, n, r) => {
		if (!this.host.photo(e) || !M(n).on) return J;
		try {
			if (e === this.host.openPhotoId()) {
				let n = this.host.openLook();
				return this.shown?.photoId === e && this.shown.key === this.keyOf(n) ? this.shown.textures : await this.texturesFor(e, n, () => !t.aborted);
			}
			let { params: r } = await this.host.storedLook(e);
			return t.aborted ? J : await this.texturesFor(e, {
				params: r,
				paramBag: n
			}, () => !t.aborted);
		} catch (e) {
			if (r.export && !(e instanceof K)) throw e;
			return J;
		}
	};
	keyOf({ params: e, paramBag: t }) {
		let { straighten: n, crop: r, transform: i, retouch: a, processVersion: o, displayTransform: s } = e;
		return JSON.stringify([
			M(t),
			n,
			r,
			i,
			a,
			o,
			s,
			le(t)
		]);
	}
	texturesFor(e, t, n) {
		return this.resolving.join(`${e}|${this.keyOf(t)}`, n, (n) => this.makeTextures(e, t, n));
	}
	async makeTextures(e, t, n) {
		let r = M(t.paramBag), i = this.host.photo(e);
		if (!i || !r.on) return J;
		let a = await this.plan(e, t, r, n);
		if (!a) return J;
		let [o, s] = await Promise.all([this.fillFor(i, t, r, a, n), this.light(i, t, a.hidden, n)]);
		if (!o) return J;
		let c = ++this.version;
		return {
			...ht(o, c),
			light: s && _t(s, c)
		};
	}
	inTurn(e) {
		let t = this.last.then(e);
		return this.last = t.catch(() => void 0), t;
	}
	async frame(e, t) {
		for (let n = 0;; n++) {
			let r = await this.inTurn(e);
			if (r && r.finalSource !== !1) return r;
			if (n === Dt.length) throw Error(Ot);
			if (await this.wait(Dt[n]), !t()) throw new K();
		}
	}
	async plan(e, { params: t, paramBag: n }, r, i) {
		let a = F(n, "places"), o = {
			...t,
			crop: {
				...t.crop,
				...wt
			},
			masks: []
		}, s = await this.frame(() => this.host.probe(e, o, a, Y), i), l = this.host.normalize({ processVersion: t.processVersion }), u = c(await this.frame(() => this.host.probe(e, l, a, Tt), i)), d = h(s, t.crop, u);
		if (!d.shown && !r.borders) return null;
		let { edge: f, margins: p } = ee(d.shown ? d : {
			l: 0,
			t: 0,
			r: 0,
			b: 0,
			shown: !1
		}, s.width / s.height);
		return {
			edge: f,
			margins: p,
			hidden: d.shown ? u : null
		};
	}
	plainParams(e, t) {
		let { processVersion: n, displayTransform: r, retouch: i } = t, a = e.exif.colorTemperature;
		return this.host.normalize({
			processVersion: n,
			displayTransform: r,
			retouch: i,
			exposure: Et,
			colorNR: 0,
			luminanceNR: 0,
			...a ? { temperature: a } : {}
		});
	}
	async light(e, { params: t, paramBag: n }, r, i) {
		let a = this.plainParams(e, t);
		return C(await this.frame(() => this.host.probe(e.id, a, F(n, "light"), Y), i), r);
	}
	async fillFor(e, { params: t, paramBag: n }, r, i, a) {
		let { l: o, t: s, r: c, b: l } = i.margins, u = ce(n), d = JSON.stringify([
			e.copyOf ?? e.id,
			e.fileSize,
			e.rotation,
			i.edge,
			[
				o,
				s,
				c,
				l
			],
			i.hidden && kt(i.hidden.cells),
			r.variation,
			r.borders,
			t.retouch,
			t.processVersion,
			t.displayTransform,
			u
		]), f = this.fills.get(d);
		return f === void 0 ? this.making.join(d, a, (n) => this.makeFill(e, t, u, r, i, d, n)) : (this.remember(d, f), f);
	}
	async makeFill(e, t, n, i, a, s, c) {
		for (let t of e.copyOf ? [e.id, e.copyOf] : [e.id]) {
			let e = await St(await this.host.photoData(t).catch(() => null), s);
			if (e) return this.remember(s, e), e;
		}
		let l = this.plainParams(e, t), u = await this.frame(() => this.host.probe(e.id, l, F(n, "photo"), a.edge), c), d = C(await this.frame(() => this.host.probe(e.id, l, F(n, "light"), Y), c)), f = r(await this.frame(() => this.host.probe(e.id, l, F(n, "ramp"), Y), c), d), p = await this.runner.make({
			picture: o(u, d, f),
			margins: a.margins,
			hidden: a.hidden,
			borders: i.borders,
			variation: i.variation
		}, c);
		return this.remember(s, p), p && this.host.putPhotoData(e.id, await xt(p, s)), p;
	}
	remember(e, t) {
		for (this.fills.delete(e), this.fills.set(e, t); this.fills.size > Ct;) this.fills.delete(this.fills.keys().next().value);
	}
	syncOpen() {
		return this.syncAgain = !0, this.syncing ??= (async () => {
			for (; this.syncAgain;) this.syncAgain = !1, await this.syncOnce();
			this.syncing = null;
		})(), this.syncing;
	}
	async syncOnce() {
		let e = this.host.openPhotoId();
		this.shown && this.shown.photoId !== e && (this.host.setTextures(this.shown.photoId, null), this.shown = null);
		let t = this.host.openLook();
		if (!e || !M(t.paramBag).on) {
			this.setStatus("off");
			return;
		}
		let n = this.keyOf(t);
		if (this.shown?.key === n) {
			this.setStatus(this.shown.status);
			return;
		}
		this.shown?.textures.map || this.host.forget(e), this.setStatus("working");
		let r = () => this.host.openPhotoId() === e;
		try {
			let i = await this.texturesFor(e, t, r);
			if (!r()) return;
			this.show(e, n, i, i.map ? "filled" : "nothing");
		} catch (t) {
			if (!r()) return;
			this.show(e, n, null, "failed"), console.warn("[Fill Edges]", t);
		}
	}
	show(e, t, n, r) {
		this.shown = {
			photoId: e,
			key: t,
			textures: n ?? J,
			status: r
		}, this.host.setTextures(e, n), this.setStatus(r);
	}
}, X, Z;
function Mt(e) {
	Z = e, X = e.react;
}
//#endregion
//#region src/Panel.tsx
var Nt = {
	on: "Fill the corners and edges that straightening, Transform or a lens correction leaves empty, with matching texture copied from the rest of the photo. The fill follows when you change the angle or the crop",
	another: "Fill the edges a different way, copying from other parts of the photo",
	borders: "Also fill pure black or white borders saved in the photo itself, such as the uneven edges of a panorama"
}, Pt = null, Ft = (e) => {
	Pt = e;
}, It = () => () => void 0;
function Lt() {
	let e = Pt;
	return X.useSyncExternalStore(e ? (t) => e.onChange(t) : It, () => e?.status() ?? "off");
}
function Rt(e, t, n) {
	let r = Z.stores.useDevelopStore.getState();
	r.setDynParams(e), r.commitEdit(t, { detail: n });
}
function zt() {
	let { Button: e, ProgressBar: t, Stack: n, Text: r, Toggle: i } = Z.ui, a = Z.i18n.useT(), o = Z.stores.useDevelopStore((e) => e.photoId), s = Z.stores.useDevelopStore((e) => e.paramBag), c = Lt(), { on: l, variation: u, borders: d } = M(s), f = a("Filling the edges");
	return /* @__PURE__ */ X.createElement(n, {
		gap: 6,
		style: { padding: 12 }
	}, /* @__PURE__ */ X.createElement(i, {
		label: a("Fill empty edges"),
		title: a(Nt.on),
		checked: l,
		disabled: !o,
		onChange: (e) => Rt(N(e), "Fill Edges", e ? "On" : "Off")
	}), /* @__PURE__ */ X.createElement(i, {
		label: a("Fill blank borders too"),
		title: a(Nt.borders),
		checked: d,
		disabled: !l,
		onChange: (e) => Rt({ [A.borders]: +!!e }, "Fill Edges", e ? "Blank borders filled" : "Blank borders left")
	}), /* @__PURE__ */ X.createElement(e, {
		size: "sm",
		title: a(Nt.another),
		disabled: c !== "filled",
		onClick: () => Rt({ [A.variation]: (u + 1) % 8 }, "Fill Edges", "Another fill")
	}, a("Try another")), c === "working" && /* @__PURE__ */ X.createElement(n, { gap: 4 }, /* @__PURE__ */ X.createElement(r, { tone: "secondary" }, f), /* @__PURE__ */ X.createElement(t, {
		indeterminate: !0,
		label: f
	})));
}
//#endregion
//#region src/glsl.ts
var Bt = (e, t) => `
// The map's first three values at a place in the photo, and 1 where it fills.
vec4 feLookUp(vec2 uv) {
  vec4 none = vec4(0.0);
  vec4 head = texelFetch(${e}, ivec2(0, 0), 0);
  if (head.x != ${q.toFixed(1)}) return none;
  vec4 photo = texelFetch(${e}, ivec2(1, 0), 0);
  bool past = any(lessThan(uv, vec2(0.0))) || any(greaterThan(uv, vec2(1.0)));
  vec2 rim = ${3 .toFixed(1)} / photo.zw;
  if (head.w < 0.5 && all(greaterThan(uv, rim)) && all(lessThan(uv, 1.0 - rim))) return none;
  highp vec2 at = uv * photo.zw + photo.xy - 0.5;
  if (any(lessThan(at, vec2(-1.0))) || any(greaterThan(at, head.yz))) return none;
  highp ivec2 last = ivec2(head.yz) - 1;
  highp ivec2 base = ivec2(floor(at));
  vec2 f = at - floor(at);
  vec4 near[4];
  float weight[4];
  float held = 0.0;
  for (int k = 0; k < 4; k++) {
    ivec2 step = ivec2(k % 2, k / 2);
    near[k] = texelFetch(${e}, clamp(base + step, ivec2(0), last) + ivec2(0, 1), 0);
    vec2 w = mix(1.0 - f, f, vec2(step));
    weight[k] = near[k].${e === "copyMap" ? "z" : "w"} > 0.5 ? w.x * w.y + 1e-4 : 0.0;
    held += weight[k];
  }
  if (held < (past ? 1e-5 : 0.5)) return none;
  int best = 0;
  float most = -1.0;
  for (int k = 0; k < 4; k++) {
    if (weight[k] <= 0.0) continue;
    float sum = 0.0;
    for (int j = 0; j < 4; j++) if (near[j].${t} == near[k].${t}) sum += weight[j];
    if (sum > most) { most = sum; best = k; }
  }
  vec3 value = vec3(0.0);
  for (int j = 0; j < 4; j++) if (near[j].${t} == near[best].${t}) value += near[j].xyz * weight[j];
  return vec4(value / most, 1.0);
}`, Vt = Bt(D, "xyz"), Ht = `
if (plain > 0.5) {
  // A measuring frame: the whole photo as it was recorded.
  slFilled = true;
  srcUv = vUv;
  // For the light, no pixel lies anywhere in the photo: a tool that draws by
  // place already carries on past the edge, so it mustn't be measured and
  // given to the copies a second time.
  if (plain > 1.5) slPlaceUv = vec2(${t.toFixed(1)});
} else if (allPlaces > 0.5) {
  // A measuring frame: every place drawn, so the light stage can say where it is.
  slFilled = true;
  srcUv = clamp(srcUv, vec2(0.0), vec2(1.0));
} else if (on > 0.5 && texelFetch(${D}, ivec2(0, 0), 0).x == ${q.toFixed(1)}) {
  slFilled = true;
  vec4 spot = feLookUp(srcUv);
  if (spot.a > 0.5) {
    vec2 size = texelFetch(${D}, ivec2(1, 0), 0).zw;
    srcUv = clamp(srcUv + spot.xy / size, vec2(0.0), vec2(1.0));
  }
}`, Ut = Bt(O, "w"), Wt = `
if (flat > 1.5) {
  // A measuring frame: greys doubling across it, for what the tone tools make of each.
  lin = vec3(exp2(mix(${n.from.toFixed(1)}, ${n.to.toFixed(1)}, vUv.x)));
} else if (flat > 0.5) {
  // A measuring frame: one grey, for what later stages make of each place.
  lin = vec3(${e.toFixed(2)});
} else if (on > 0.5) {
  vec4 spot = feLookUp(slPlaceUv);
  if (spot.a > 0.5) {
    // Also for a later stage that puts a colour of its own passes in place of
    // lin, a blur's, which was made from the photo without this.
    slFillGain = exp(spot.rgb);
    lin *= slFillGain;
  }
}`, Gt = `
vec3 feLight(vec2 uv) {
  vec2 size = vec2(textureSize(${k}, 0));
  return textureLod(${k}, (clamp(uv, 0.0, 1.0) * (size - 2.0) + 1.0) / size, 0.0).rgb;
}`, Kt = `
if (places > 0.5) {
  // A measuring frame: where each pixel lies in the photo, as a colour.
  lin = vec3(slPlaceUv, 0.0);
} else if (on > 0.5 && slPlaceUv != srcUv && texelFetch(${k}, ivec2(0, 0), 0).a > 0.5 && textureSize(${k}, 0).x > 1) {
  lin *= exp(feLight(slPlaceUv) - feLight(srcUv));
}`, qt = (e) => ({
	key: e,
	kind: "dynamic",
	format: "rgba16f",
	perPhoto: !0
}), Q = (e, t) => ({
	key: e,
	glslType: "float",
	default: 0,
	range: {
		min: 0,
		max: 1,
		step: 1
	},
	...t ? { label: t } : {}
}), Jt = [
	{
		id: w,
		name: "Fill Edges",
		phase: "geometry",
		fillsFrame: !0,
		uniforms: [
			Q("on", "Fill empty edges"),
			{
				...Q("plain"),
				range: {
					min: 0,
					max: 2,
					step: 1
				}
			},
			Q("allPlaces")
		],
		dataKeys: [{
			key: "variation",
			glslType: "int",
			default: 0,
			range: {
				min: 0,
				max: 7,
				step: 1
			},
			label: "Variation"
		}, {
			key: "borders",
			glslType: "int",
			default: 0,
			range: {
				min: 0,
				max: 1,
				step: 1
			},
			label: "Fill blank borders too"
		}],
		textures: [qt(D)],
		dormantWhen: {
			on: 0,
			plain: 0,
			allPlaces: 0
		},
		helpers: Vt,
		glsl: Ht
	},
	{
		id: T,
		name: "Fill Edges tone",
		phase: "scene-linear",
		anchor: "tone",
		priority: 1,
		uniforms: [Q("on"), {
			...Q("flat"),
			range: {
				min: 0,
				max: 2,
				step: 1
			}
		}],
		textures: [qt(O)],
		dormantWhen: {
			on: 0,
			flat: 0
		},
		helpers: Ut,
		glsl: Wt
	},
	{
		id: E,
		name: "Fill Edges light",
		phase: "scene-linear",
		priority: 100.1,
		uniforms: [Q("on"), Q("places")],
		textures: [qt(k)],
		dormantWhen: {
			on: 0,
			places: 0
		},
		helpers: Gt,
		glsl: Kt
	},
	{
		id: ie,
		name: "Fill Edges probe",
		phase: "scene-linear",
		priority: 100.11,
		uniforms: [Q("on")],
		dormantWhen: { on: 0 },
		glsl: ""
	}
], Yt = "fill", Xt = [
	[
		"map",
		w,
		D
	],
	[
		"gain",
		T,
		O
	],
	[
		"light",
		E,
		k
	]
], $ = null;
function Zt(e) {
	let t = () => e.stores.useDevelopStore.getState();
	return {
		photo: (t) => e.stores.useCatalogStore.getState().photos.find((e) => e.id === t),
		openPhotoId: () => t().photoId,
		openLook: () => ({
			params: t().params,
			paramBag: t().paramBag
		}),
		storedLook: (t) => e.catalog.getLook(t),
		normalize: (t) => e.develop.normalizeParams(t),
		probe: (t, n, r, i) => e.develop.renderPhotoFloatFrame(t, n, {
			point: "stage-input",
			stage: ie,
			paramBag: r,
			maxEdge: i
		}),
		photoData: (t) => e.develop.getPhotoData(Yt, t),
		putPhotoData: (t, n) => e.develop.putPhotoData(Yt, n, t),
		setTextures: (t, n) => {
			for (let [r, i, a] of Xt) e.setStageTexture(i, a, n?.[r] ?? null, t);
		},
		forget: (t) => {
			for (let [, n, r] of Xt) e.dropStageTextureVariants(n, r, t);
		}
	};
}
function Qt(e) {
	Mt(e), $?.();
	let t = Zt(e), n = new jt(t, typeof Worker == "function" ? ft() : pt());
	Ft(n);
	for (let t of Jt) e.registerProcessingStage(t);
	for (let [t, r, i] of Xt) e.setStageTextureProvider(r, i, async (e, r, i, a) => (await n.provide(e, r, i, a))[t], { exportCopies: !0 });
	e.registerPanel({
		id: re,
		title: "Fill Edges",
		component: zt,
		defaultDock: {
			module: "develop",
			direction: "left",
			width: 240
		},
		modules: ["develop"],
		onReset: () => {
			let t = e.stores.useDevelopStore.getState();
			t.setDynParams(ae()), t.commitEdit("Fill Edges reset");
		}
	});
	let r = null, i = [
		e.stores.useDevelopStore.subscribe((e, t) => {
			(e.photoId !== t.photoId || e.history !== t.history || e.historyIndex !== t.historyIndex) && n.syncOpen();
		}),
		e.events.onBroadcast((n) => {
			let r = n.type === "edit-update" ? n.payload.photoId : null;
			r && r !== e.stores.useDevelopStore.getState().photoId && t.forget(r);
		}),
		n.onChange(() => {
			let { photoId: t, paramBag: i } = e.stores.useDevelopStore.getState(), a = n.status(), { borders: o } = M(i), s = `${t}|${o}`;
			a === "off" && (r = null), !(a !== "nothing" && a !== "failed" || r === s) && (r = s, e.ui.notify(a === "failed" ? {
				message: e.i18n.t("Fill Edges couldn't read this photo to fill it."),
				tone: "warning"
			} : {
				message: e.i18n.t(o ? "This photo has no empty edges or blank borders to fill." : "This photo has no empty edges to fill. Turn off Constrain to image in Crop & Straighten to keep the corners a straighten leaves."),
				tone: "info"
			}));
		})
	];
	$ = () => {
		for (let e of i) e();
		Ft(null), n.dispose(), $ = null;
	}, n.syncOpen();
}
function $t() {
	$?.();
}
//#endregion
export { Qt as activate, $t as deactivate, Zt as hostFor };

//# sourceMappingURL=index.js.map