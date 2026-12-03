const $ = id => document.getElementById(id);
const signalCanvas = $("signalCanvas"), heroCanvas = $("heroCanvas");
const filteredCanvas=$("filteredCanvas"),spectrumCanvas=$("spectrumCanvas");
let signal = [], selectedFile = null, latest = null, peaksNow=[], filtNow=[], fsNow=360;

function gaussian(x,m,s,a){return a*Math.exp(-.5*((x-m)/s)**2)}
function sampleSignal(){
  const fs=360,seconds=8,out=[];
  for(let i=0;i<fs*seconds;i++){
    const t=i/fs,p=(t%0.82)/0.82;
    let y=gaussian(p,.18,.035,.12)+gaussian(p,.39,.012,-.14)+gaussian(p,.42,.009,1)+gaussian(p,.445,.014,-.25)+gaussian(p,.68,.07,.3);
    y+=.012*Math.sin(2*Math.PI*.35*t)+.006*Math.sin(i*2.17);out.push(y);
  }return out;
}
function plot(canvas,data,glow=true,peaks=[]){
  const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  canvas.width=Math.max(1,Math.floor(rect.width*dpr));canvas.height=Math.max(1,Math.floor(rect.height*dpr));
  const c=canvas.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);const w=rect.width,h=rect.height;c.clearRect(0,0,w,h);
  if(!data.length)return;const step=Math.max(1,Math.ceil(data.length/(w*2))),pts=[];
  for(let i=0;i<data.length;i+=step)pts.push(data[i]);
  const lo=Math.min(...pts),hi=Math.max(...pts),range=Math.max(.00001,hi-lo),pad=14;
  c.beginPath();pts.forEach((v,i)=>{const x=i/(pts.length-1||1)*w,y=h-pad-(v-lo)/range*(h-pad*2);i?c.lineTo(x,y):c.moveTo(x,y)});
  c.strokeStyle=getComputedStyle(document.body).getPropertyValue("--cyan").trim()||"#65dce8";c.lineWidth=1.65;c.shadowColor=c.strokeStyle;c.shadowBlur=glow?7:0;c.stroke();c.shadowBlur=0;
  c.fillStyle="#a08cff";peaks.forEach(i=>{const x=(i/step)/(pts.length-1||1)*w,y=h-pad-(data[i]-lo)/range*(h-pad*2);c.beginPath();c.arc(x,y,3.4,0,6.283);c.fill()});
}
function average(a,n){return a.map((_,i)=>{let s=0,k=0;for(let j=Math.max(0,i-n);j<=Math.min(a.length-1,i+n);j++){s+=a[j];k++}return s/k})}
function filterSignal(a,fs){
  const n=a.length,w=Math.max(3,Math.round(.6*fs)),pre=new Float64Array(n+1);
  for(let i=0;i<n;i++)pre[i+1]=pre[i]+a[i];
  return average(a.map((v,i)=>{const l=Math.max(0,i-(w>>1)),r=Math.min(n,i+(w>>1)+1);return v-(pre[r]-pre[l])/(r-l)}),2);
}
function fft(re,im){const n=re.length;for(let i=1,j=0;i<n;i++){let b=n>>1;for(;j&b;b>>=1)j^=b;j^=b;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
  for(let len=2;len<=n;len<<=1){const ang=-2*Math.PI/len;for(let i=0;i<n;i+=len)for(let k=0;k<len/2;k++){const c=Math.cos(ang*k),s=Math.sin(ang*k),p=i+k,q=p+len/2,xr=re[q]*c-im[q]*s,xi=re[q]*s+im[q]*c;re[q]=re[p]-xr;im[q]=im[p]-xi;re[p]+=xr;im[p]+=xi}}}
function drawSpectrum(a,fs){
  if(a.length<64)return;const N=Math.min(8192,2**Math.floor(Math.log2(a.length))),re=new Float64Array(N),im=new Float64Array(N);
  for(let i=0;i<N;i++)re[i]=a[i]*(.5-.5*Math.cos(2*Math.PI*i/(N-1)));fft(re,im);
  const df=fs/N,max=Math.min(N/2,Math.floor(40/df)),m=[];for(let i=0;i<max;i++)m.push(Math.hypot(re[i],im[i]));
  const lo=Math.ceil(.5/df),top=Math.max(...m.slice(lo));let f0=lo;for(let i=lo+1;i<max-1;i++)if(m[i]>.35*top&&m[i]>=m[i-1]&&m[i]>=m[i+1]){f0=i;break}
  plot(spectrumCanvas,m);$("specNote").textContent=`FUNDAMENTAL ≈ ${(f0*df).toFixed(2)} Hz (≈ ${Math.round(f0*df*60)} BPM)`;
}
function detectRPeaks(a,fs){
  const sm=average(a,2),mean=sm.reduce((x,y)=>x+y,0)/sm.length;
  const sd=Math.sqrt(sm.reduce((x,y)=>x+(y-mean)**2,0)/sm.length),srt=[...sm].sort((x,y)=>x-y),p99=srt[Math.floor(.99*(srt.length-1))],th=mean+.55*(p99-mean),minDist=Math.floor(.28*fs),peaks=[];
  for(let i=1;i<sm.length-1;i++)if(sm[i]>th&&sm[i]>sm[i-1]&&sm[i]>=sm[i+1]){
    if(!peaks.length||i-peaks.at(-1)>=minDist)peaks.push(i);
    else if(sm[i]>sm[peaks.at(-1)])peaks[peaks.length-1]=i;
  }return peaks;
}
const NAMES={N:"Normal",S:"Supraventricular",V:"Ventricular",F:"Fusion",Q:"Unclassified"};
function showClass(rhythm,f,p,fs){
  const M=AI.model,rule=`Rule-based rhythm check: ${rhythm}.`;
  if(!M){$("resClass").textContent="Not installed yet";$("modelExplanation").textContent=`${rule} The AI model file (model.json) has not been added to this site yet.`;return}
  const X=AI.feats(f,fs,p);if(!X.length){$("resClass").textContent="Not enough beats";$("modelExplanation").textContent=rule;return}
  const cnt={};AI.predict(X).forEach(q=>{const k=M.classes[q.indexOf(Math.max(...q))];cnt[k]=(cnt[k]||0)+1});
  const top=Object.entries(cnt).sort((a,b)=>b[1]-a[1]),ab=X.length-(cnt.N||0);
  $("resClass").textContent=`${NAMES[top[0][0]]} (${top[0][1]}/${X.length} beats)`;
  $("modelExplanation").textContent=`${rule} AI beat classes: ${top.map(([k,v])=>`${NAMES[k]} ${v}`).join(", ")}. ${ab?`${ab} beat(s) were labelled non-normal. This is an experimental result, not a diagnosis.`:"All beats were labelled normal."}`;
}
function runAnalysis(){
  const fs=Number($("samplingRate").value);
  if(!Number.isFinite(fs)||fs<50||fs>2000){alert("Sampling rate must be between 50 and 2000 Hz.");return}
  if(signal.length<50){alert("Please load at least 50 numeric samples.");return}
  const filt=filterSignal(signal,fs),peaks=detectRPeaks(filt,fs),rr=peaks.slice(1).map((p,i)=>(p-peaks[i])/fs*1000);
  const mean=rr.length?rr.reduce((a,b)=>a+b,0)/rr.length:0,sd=rr.length>1?Math.sqrt(rr.reduce((a,b)=>a+(b-mean)**2,0)/(rr.length-1)):0,bpm=mean?60000/mean:0;
  latest={peaks,rr,mean,sd,bpm};peaksNow=peaks;filtNow=filt;fsNow=fs;drawAll();
  $("metricHr").innerHTML=bpm?`${Math.round(bpm)} <small>BPM</small>`:"—";
  $("metricPeaks").textContent=peaks.length;$("metricRr").innerHTML=mean?`${Math.round(mean)} <small>ms</small>`:"—";
  $("resHr").textContent=bpm?`${Math.round(bpm)} BPM`:"Insufficient peaks";$("resRr").textContent=mean?`${Math.round(mean)} ms`:"—";$("resSd").textContent=rr.length>1?`${Math.round(sd)} ms`:"Insufficient data";
  $("resultBanner").innerHTML=`<span class="result-icon">✓</span><div><b>Signal analysis complete</b><small>${selectedFile||"Illustrative sample"} · ${signal.length.toLocaleString()} samples</small></div>`;
  const cv=mean?sd/mean:0;let rhythm;if(peaks.length<4)rhythm="Not enough beats";else if(cv>.15)rhythm="Irregular rhythm pattern";else if(bpm<60)rhythm="Regular · slow rate";else if(bpm>100)rhythm="Regular · fast rate";else rhythm="Regular · normal rate";
  showClass(rhythm,filt,peaks,fs);
  callBackend(fs).catch(()=>{});
}
async function callBackend(fs){
  if(!API_BASE) return;
  try{
    const statusResponse=await fetch(`${API_BASE}/api/status`);
    if(!statusResponse.ok) throw Error("API unavailable");
    const status=await statusResponse.json();
    $("backendState").textContent=status.model_loaded?"AI model loaded":"API online · model not trained";
    $("apiLabel").textContent="API ONLINE";
    $("metricModel").textContent=status.model_loaded?"Model ready":"Not trained";
    $("metricModelFoot").textContent=status.model_loaded?"Model artifact detected":"Train the model to enable inference";
    const body=JSON.stringify({samples:signal,sampling_rate:fs});
    const summaryResponse=await fetch(`${API_BASE}/api/analyze`,{method:"POST",headers:{"Content-Type":"application/json"},body});
    if(summaryResponse.ok){
      const summary=await summaryResponse.json();
      filtNow=summary.filtered_samples;peaksNow=summary.r_peaks;drawAll();
      $("metricPeaks").textContent=summary.r_peak_count;
      $("metricHr").innerHTML=summary.estimated_heart_rate_bpm?`${Math.round(summary.estimated_heart_rate_bpm)} <small>BPM</small>`:"—";
      $("metricRr").innerHTML=summary.mean_rr_ms?`${Math.round(summary.mean_rr_ms)} <small>ms</small>`:"—";
      $("resHr").textContent=summary.estimated_heart_rate_bpm?`${Math.round(summary.estimated_heart_rate_bpm)} BPM`:"Insufficient peaks";
      $("resRr").textContent=summary.mean_rr_ms?`${Math.round(summary.mean_rr_ms)} ms`:"—";
      $("resSd").textContent=summary.rr_sd_ms===null?"Insufficient data":`${Math.round(summary.rr_sd_ms)} ms`;
    }
    if(status.model_loaded){
      const predResponse=await fetch(`${API_BASE}/api/predict-beats`,{method:"POST",headers:{"Content-Type":"application/json"},body});
      if(predResponse.ok){
        const pred=await predResponse.json();
        const counts={};pred.predictions.forEach(item=>{counts[item.class_name]=(counts[item.class_name]||0)+1});
        const top=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0];
        $("resClass").textContent=top?`${top[0]} (${top[1]} beats)`:"No beats classified";
        $("modelExplanation").textContent=`Experimental beat-level model output across ${pred.predictions.length} detected beats. ${pred.warning}`;
      }else{
        const err=await predResponse.json().catch(()=>({detail:"Prediction unavailable"}));
        $("resClass").textContent="Prediction unavailable";
        $("modelExplanation").textContent=err.detail||"Model prediction failed.";
      }
    }else{
      $("resClass").textContent="Model not trained";
      $("modelExplanation").textContent="The API is online, but no trained model artifact is installed. Train it using backend/scripts/train_model.py.";
    }
  }catch(e){
    $("backendState").textContent="API unavailable";$("apiLabel").textContent="OFFLINE";
    $("modelExplanation").textContent="Could not reach the configured API. Check the API URL and CORS settings.";
  }
}
function parseCSV(text){
  const values=[];for(const line of text.split(/\r?\n/)){const raw=line.trim();if(!raw)continue;const first=raw.split(/[;,\t]/)[0].trim();const n=Number(first);if(first!==""&&Number.isFinite(n))values.push(n)}return values;
}
$("csvInput").addEventListener("change",async e=>{
  const f=e.target.files[0];if(!f)return;const values=parseCSV(await f.text());
  if(values.length<50){alert("No usable ECG data found. Use a CSV with one numeric sample per row.");return}
  signal=values;selectedFile=f.name;$("fileStatus").textContent=`${f.name} · ${values.length.toLocaleString()} samples`;plot(signalCanvas,signal);runAnalysis();
});
$("analyzeBtn").addEventListener("click",runAnalysis);
$("resetSample").addEventListener("click",()=>{signal=sampleSignal();selectedFile=null;$("fileStatus").textContent="Using built-in illustrative sample";plot(signalCanvas,signal);runAnalysis()});
$("themeToggle").addEventListener("click",()=>{const next=document.body.dataset.theme==="dark"?"light":"dark";document.body.dataset.theme=next;$("themeToggle").textContent=next==="dark"?"☼":"☾";drawAll()});
function drawAll(){plot(signalCanvas,signal,true,peaksNow);plot(heroCanvas,signal);plot(filteredCanvas,filtNow,true,peaksNow);drawSpectrum(filtNow,fsNow)}
const API_BASE=window.CARDIOAI_API_URL||"";
async function checkAPI(){
  if(!API_BASE){$("backendState").textContent="Browser analysis · no API";$("apiLabel").textContent="DEMO MODE";$("metricModel").textContent="Browser mode";$("metricModelFoot").textContent="Rule-based analysis runs in your browser";return}
  try{const r=await fetch(`${API_BASE}/api/status`);const d=await r.json();$("backendState").textContent=d.model_loaded?"AI model loaded":"API online · model not trained";$("apiLabel").textContent="API ONLINE";$("metricModel").textContent=d.model_loaded?"Model ready":"Not trained";$("metricModelFoot").textContent=d.model_loaded?"Model artifact detected":"Train the model to enable inference"}
  catch(e){$("backendState").textContent="API unavailable";$("apiLabel").textContent="OFFLINE"}
}
signal=sampleSignal();drawAll();runAnalysis();checkAPI();
AI.load().then(ok=>{if(ok){$("metricModel").textContent="AI model ready";$("metricModelFoot").textContent="Runs in your browser";$("apiLabel").textContent="AI READY"}runAnalysis()});
window.addEventListener("resize",drawAll);

async function loadMetrics(){
  const el=$("metricsBody");
  try{const r=await fetch("model_results.json",{cache:"no-store"});if(!r.ok)throw 0;const m=await r.json(),f=v=>(v*100).toFixed(1)+"%",n=m.classes.length;
    let h=`<p class="small-muted">${m.model||"Model"} · overall accuracy ${f(m.accuracy)}</p><div style="overflow-x:auto"><table class="mtable"><tr><th>Class</th><th>Precision</th><th>Recall</th><th>F1</th><th>Beats</th></tr>`;
    m.classes.forEach((c,i)=>h+=`<tr><td>${c}</td><td>${f(m.precision[i])}</td><td>${f(m.recall[i])}</td><td>${f(m.f1[i])}</td><td>${m.support[i]}</td></tr>`);
    h+=`</table></div><h4>Confusion matrix (rows: true class, columns: predicted)</h4><div class="cm" style="grid-template-columns:repeat(${n+1},1fr)"><div></div>${m.classes.map(c=>`<div><b>${c}</b></div>`).join("")}`;
    m.confusion_matrix.forEach((row,i)=>{const s=row.reduce((a,b)=>a+b,0)||1;h+=`<div><b>${m.classes[i]}</b></div>`+row.map(v=>`<div style="background:rgba(160,140,255,${(.12+.8*v/s).toFixed(2)})">${v}</div>`).join("")});
    el.innerHTML=h+"</div>";
  }catch(e){el.textContent="No trained-model results are published yet. After training, upload model_results.json next to index.html and refresh."}
}
loadMetrics();
