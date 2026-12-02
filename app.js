const $ = id => document.getElementById(id);
const signalCanvas = $("signalCanvas"), heroCanvas = $("heroCanvas");
let signal = [], selectedFile = null, latest = null;

function gaussian(x,m,s,a){return a*Math.exp(-.5*((x-m)/s)**2)}
function sampleSignal(){
  const fs=360,seconds=8,out=[];
  for(let i=0;i<fs*seconds;i++){
    const t=i/fs,p=(t%0.82)/0.82;
    let y=gaussian(p,.18,.035,.12)+gaussian(p,.39,.012,-.14)+gaussian(p,.42,.009,1)+gaussian(p,.445,.014,-.25)+gaussian(p,.68,.07,.3);
    y+=.012*Math.sin(2*Math.PI*.35*t)+.006*Math.sin(i*2.17);out.push(y);
  }return out;
}
function plot(canvas,data,glow=true){
  const rect=canvas.getBoundingClientRect(),dpr=window.devicePixelRatio||1;
  canvas.width=Math.max(1,Math.floor(rect.width*dpr));canvas.height=Math.max(1,Math.floor(rect.height*dpr));
  const c=canvas.getContext("2d");c.setTransform(dpr,0,0,dpr,0,0);const w=rect.width,h=rect.height;c.clearRect(0,0,w,h);
  if(!data.length)return;const step=Math.max(1,Math.ceil(data.length/(w*2))),pts=[];
  for(let i=0;i<data.length;i+=step)pts.push(data[i]);
  const lo=Math.min(...pts),hi=Math.max(...pts),range=Math.max(.00001,hi-lo),pad=14;
  c.beginPath();pts.forEach((v,i)=>{const x=i/(pts.length-1||1)*w,y=h-pad-(v-lo)/range*(h-pad*2);i?c.lineTo(x,y):c.moveTo(x,y)});
  c.strokeStyle=getComputedStyle(document.body).getPropertyValue("--cyan").trim()||"#65dce8";c.lineWidth=1.65;c.shadowColor=c.strokeStyle;c.shadowBlur=glow?7:0;c.stroke();c.shadowBlur=0;
}
function average(a,n){return a.map((_,i)=>{let s=0,k=0;for(let j=Math.max(0,i-n);j<=Math.min(a.length-1,i+n);j++){s+=a[j];k++}return s/k})}
function detectRPeaks(a,fs){
  const sm=average(a,2),mean=sm.reduce((x,y)=>x+y,0)/sm.length;
  const sd=Math.sqrt(sm.reduce((x,y)=>x+(y-mean)**2,0)/sm.length),th=mean+.75*sd,minDist=Math.floor(.28*fs),peaks=[];
  for(let i=1;i<sm.length-1;i++)if(sm[i]>th&&sm[i]>sm[i-1]&&sm[i]>=sm[i+1]){
    if(!peaks.length||i-peaks.at(-1)>=minDist)peaks.push(i);
    else if(sm[i]>sm[peaks.at(-1)])peaks[peaks.length-1]=i;
  }return peaks;
}
function runAnalysis(){
  const fs=Number($("samplingRate").value);
  if(!Number.isFinite(fs)||fs<50||fs>2000){alert("Sampling rate must be between 50 and 2000 Hz.");return}
  if(signal.length<50){alert("Please load at least 50 numeric samples.");return}
  const peaks=detectRPeaks(signal,fs),rr=peaks.slice(1).map((p,i)=>(p-peaks[i])/fs*1000);
  const mean=rr.length?rr.reduce((a,b)=>a+b,0)/rr.length:0,sd=rr.length>1?Math.sqrt(rr.reduce((a,b)=>a+(b-mean)**2,0)/(rr.length-1)):0,bpm=mean?60000/mean:0;
  latest={peaks,rr,mean,sd,bpm};
  $("metricHr").innerHTML=bpm?`${Math.round(bpm)} <small>BPM</small>`:"—";
  $("metricPeaks").textContent=peaks.length;$("metricRr").innerHTML=mean?`${Math.round(mean)} <small>ms</small>`:"—";
  $("resHr").textContent=bpm?`${Math.round(bpm)} BPM`:"Insufficient peaks";$("resRr").textContent=mean?`${Math.round(mean)} ms`:"—";$("resSd").textContent=rr.length>1?`${Math.round(sd)} ms`:"Insufficient data";
  $("resultBanner").innerHTML=`<span class="result-icon">✓</span><div><b>Signal analysis complete</b><small>${selectedFile||"Illustrative sample"} · ${signal.length.toLocaleString()} samples</small></div>`;
  $("resClass").textContent="Model not connected";
  $("modelExplanation").textContent="Signal statistics are computed locally. Connect and train the backend model to obtain an experimental beat classification.";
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
function drawAll(){plot(signalCanvas,signal);plot(heroCanvas,signal)}
const API_BASE=window.CARDIOAI_API_URL||"";
async function checkAPI(){
  if(!API_BASE){$("backendState").textContent="Static demo · API not configured";$("apiLabel").textContent="DEMO MODE";$("metricModel").textContent="Not connected";$("metricModelFoot").textContent="Python API URL not configured";return}
  try{const r=await fetch(`${API_BASE}/api/status`);const d=await r.json();$("backendState").textContent=d.model_loaded?"AI model loaded":"API online · model not trained";$("apiLabel").textContent="API ONLINE";$("metricModel").textContent=d.model_loaded?"Model ready":"Not trained";$("metricModelFoot").textContent=d.model_loaded?"Model artifact detected":"Train the model to enable inference"}
  catch(e){$("backendState").textContent="API unavailable";$("apiLabel").textContent="OFFLINE"}
}
signal=sampleSignal();drawAll();runAnalysis();checkAPI();
window.addEventListener("resize",drawAll);
