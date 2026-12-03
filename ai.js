const AI={model:null,
 async load(){try{const r=await fetch("model.json",{cache:"no-store"});if(!r.ok)throw 0;this.model=await r.json()}catch(e){this.model=null}return !!this.model},
 feats(f,fs,p){
  const n=p.length,r=[0],out=[];for(let j=1;j<n;j++)r.push((p[j]-p[j-1])/fs);if(n<2)return out;
  const at=i=>f[Math.min(f.length-1,Math.max(0,i))];
  for(let i=0;i<n;i++){
   const prev=i>0?r[i]:r[1],next=i<n-1?r[i+1]:r[i];let s=0,k=0;for(let j=Math.max(1,i-7);j<=i;j++){s+=r[j];k++}
   const local=i>0?s/k:prev,x=[];
   for(let q=-90;q<90;q+=2){const t=p[i]+q*fs/360,a=Math.floor(t),w=t-a;x.push(at(a)+(at(a+1)-at(a))*w)}
   const m=x.reduce((a,b)=>a+b,0)/x.length,sd=Math.sqrt(x.reduce((a,b)=>a+(b-m)**2,0)/x.length)+1e-6;
   out.push([...x.map(v=>(v-m)/sd),prev,next,prev/local]);
  }return out},
 predict(X){const M=this.model;return X.map(x=>{
   const z=x.map((v,i)=>(v-M.mean[i])/M.scale[i]),
   h=M.b1.map((b,j)=>{let s=b;for(let i=0;i<z.length;i++)s+=z[i]*M.W1[i][j];return Math.max(0,s)}),
   o=M.b2.map((b,j)=>{let s=b;for(let i=0;i<h.length;i++)s+=h[i]*M.W2[i][j];return s}),
   mx=Math.max(...o),e=o.map(v=>Math.exp(v-mx)),t=e.reduce((a,b)=>a+b,0);return e.map(v=>v/t)})}};
if(typeof module!=="undefined")module.exports=AI;
