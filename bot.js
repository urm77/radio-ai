(function(){
const KB=[
[["what is ecg","what is an ecg","electrocardiogram","what does ecg"],"An ECG (electrocardiogram) records the heart's electrical activity over time. Each heartbeat appears as a repeating pattern of P wave, QRS complex and T wave."],
[["p wave"],"The P wave is the small bump before the QRS. It shows the atria (upper chambers) contracting. Missing or unclear P waves can be seen in some rhythm problems such as atrial fibrillation."],
[["qrs","r peak","r-peak","rpeak","spike"],"The QRS complex is the tall, sharp spike when the ventricles contract. The tip of the spike is the R-peak. This site detects R-peaks to measure heart rate and rhythm regularity."],
[["t wave"],"The T wave is the rounded bump after the QRS. It shows the ventricles recovering (repolarising). Tall T waves can be mistaken for R-peaks by weak detectors, so this site filters the signal first."],
[["rr","interval","rr interval"],"The RR interval is the time between two consecutive R-peaks. Heart rate = 60 / RR (in seconds). If RR intervals vary a lot, the rhythm is irregular."],
[["heart rate","bpm","beats per minute","normal rate"],"BPM means beats per minute. A normal resting adult rate is roughly 60-100 BPM. This site estimates BPM as 60000 / mean RR (ms)."],
[["bradycardia","slow heart"],"Bradycardia means a resting heart rate below 60 BPM. It can be normal in athletes but can also have medical causes. This site labels it 'Regular · slow rate'."],
[["tachycardia","fast heart"],"Tachycardia means a resting heart rate above 100 BPM. It can be caused by exercise, stress, fever or heart conditions. This site labels it 'Regular · fast rate'."],
[["arrhythmia","abnormal rhythm","irregular"],"An arrhythmia is an abnormal heart rhythm: too fast, too slow or irregular. Here, 'Irregular rhythm pattern' appears when RR-interval variability is above 15%."],
[["afib","atrial fibrillation","fibrillation"],"Atrial fibrillation (AFib) gives an irregularly irregular rhythm with no clear P waves. This site can flag high RR variability, but it cannot diagnose AFib."],
[["pvc","ventricular","premature"],"A premature ventricular contraction (class V) is an early, wide beat that starts in the ventricles. They are common, and usually harmless when occasional."],
[["supraventricular","pac"],"Class S beats start above the ventricles, for example premature atrial contractions. They usually look narrow but arrive early."],
[["fusion"],"A fusion beat (class F) happens when a normal beat and a ventricular beat occur together, giving a mixed shape."],
[["classes","aami","n s v","n s v f q","categories","five classes"],"The AI uses 5 AAMI classes: N (Normal), S (Supraventricular), V (Ventricular), F (Fusion) and Q (Unclassified/paced)."],
[["mit-bih","mitbih","dataset","physionet","database"],"MIT-BIH Arrhythmia Database is a public PhysioNet dataset: 48 half-hour two-lead recordings at 360 Hz with beat annotations by cardiologists. The model is trained on it."],
[["sampling rate","hz","frequency of sampling"],"Sampling rate is how many samples per second the signal has. MIT-BIH uses 360 Hz. Set the same value in the 'Sampling rate' box, otherwise BPM will be wrong."],
[["filter","baseline","noise","wander"],"Baseline wander is a slow drift (for example from breathing). The site removes it with a moving-average high-pass filter, then smooths noise with a short averaging filter."],
[["fourier","fft","spectrum","frequency"],"The Fourier transform splits a signal into frequencies. In an ECG spectrum, the first strong peak is the heart-rate frequency (about 1.2 Hz = 72 BPM), followed by harmonics."],
[["precision","recall","f1"],"Precision = of the beats predicted as a class, how many were right. Recall = of the real beats of a class, how many were found. F1 is their harmonic mean."],
[["confusion matrix","confusion"],"A confusion matrix shows true classes in rows and predicted classes in columns. The diagonal is correct predictions; off-diagonal cells are mistakes."],
[["accuracy"],"Accuracy can be misleading on ECG data because most beats are normal. Look at precision, recall and F1 for each class, especially S and V."],
[["diagnose","diagnosis","medical","doctor","clinical","safe"],"This site is educational and research-only. It is not a medical device and must not be used for diagnosis or treatment decisions. Please ask a doctor about health concerns."],
[["chest pain","heart attack","dizzy","faint","emergency","pain"],"If you have chest pain, fainting, severe shortness of breath or think you are having a heart attack, contact your local emergency number or a doctor immediately. This site cannot help with medical emergencies."],
[["csv","upload","file","format"],"Upload a .csv with one number per row (first column is used). A header row such as 'ecg' is fine. Need at least 50 samples; about 10 seconds of data works best."],
[["how to use","how do i use","how does this work","how it works"],"1) Upload an ECG CSV (or use the sample). 2) Set the sampling rate. 3) Click 'Analyze signal'. You get heart rate, RR statistics, marked R-peaks, the filtered signal, the Fourier spectrum and the AI beat classification."],
[["wrong bpm","bpm wrong","wrong heart rate","not correct","incorrect","wrong result"],"Wrong BPM is usually caused by: 1) wrong sampling rate, 2) very noisy signal, 3) inverted or very low R-peaks, or 4) a signal shorter than a few seconds. Check the purple dots on the chart: they should sit on the R-peaks."],
[["ai not","model not","not installed","model.json","ai classification","no ai","does it use ai","machine learning"],"The AI is a small neural network that runs in your browser. It needs the file model.json next to index.html. If the result says 'Not installed yet', train the model in the Colab notebook and upload model.json and model_results.json to the repository."],
[["rule-based","rule based"],"The rule-based label uses only RR intervals: variability above 15% = irregular; otherwise slow (<60), fast (>100) or normal. It is a simple screening rule, not AI and not a diagnosis."],
[["purple","dots","marked"],"The purple dots are the detected R-peaks. If dots are missing or sit on the wrong waves, the signal may be too noisy or the sampling rate may be wrong."],
[["404","not updating","old version","not changed","cache","does not load","doesn't load","blank"],"If the site does not update: 1) wait 1-2 minutes after committing, 2) close and reopen the page, 3) check Settings > Pages is set to branch main / root, 4) make sure index.html is in the repository root."],
[["bug","error","problem","issue","not working","broken","crash","report"],"For a bug, please note: the file you used, the sampling rate, what you expected and what happened. Try reloading first. You can report it on the repository's Issues tab (github.com/urm77/radio-ai/issues)."],
[["limit","limitation","accuracy of ai","reliable","trust"],"Limits: the AI sees one lead at a time, was trained on a small public dataset of 47 patients, and only positive R-peaks are detected by the browser detector. It is a learning prototype, not a validated clinical tool."],
[["hello","hi","hey","salam"],"Hello! Ask me about ECG signals (waves, rhythms, BPM, classes) or about problems using this site."]
];
const css=document.createElement("style");css.textContent=`
#bot-fab{position:fixed;right:18px;bottom:18px;width:54px;height:54px;border-radius:50%;border:0;background:linear-gradient(135deg,#a08cff,#75a9ff);color:#fff;font-size:24px;cursor:pointer;z-index:90;box-shadow:0 8px 24px rgba(117,169,255,.35)}
#bot-box{position:fixed;right:18px;bottom:84px;width:min(360px,calc(100vw - 28px));height:min(480px,calc(100vh - 170px));background:var(--panel);color:var(--text);border:1px solid var(--line);border-radius:18px;display:none;flex-direction:column;z-index:90;box-shadow:0 18px 50px rgba(0,0,0,.4);overflow:hidden}
#bot-box.open{display:flex}#bot-head{padding:13px 15px;border-bottom:1px solid var(--line);font-weight:700;display:flex;justify-content:space-between}
#bot-head small{display:block;font-weight:400;color:var(--muted);font-size:11px}#bot-msgs{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:9px}
.bm{max-width:88%;padding:9px 12px;border-radius:14px;font-size:13.5px;line-height:1.45}.bm.b{background:var(--panel2);align-self:flex-start}.bm.u{background:linear-gradient(135deg,#a08cff,#75a9ff);color:#fff;align-self:flex-end}
#bot-chips{display:flex;gap:6px;flex-wrap:wrap;padding:0 12px 8px}#bot-chips button{background:transparent;color:var(--purple);border:1px solid var(--line);border-radius:99px;padding:5px 10px;font-size:11.5px;cursor:pointer}
#bot-form{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line)}#bot-in{flex:1;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:10px;padding:9px 11px;font-size:14px;min-width:0}
#bot-send{background:var(--purple);color:#fff;border:0;border-radius:10px;padding:0 14px;cursor:pointer}
@media(max-width:680px){#bot-fab{bottom:76px}#bot-box{bottom:140px;height:min(440px,calc(100vh - 230px))}}`;
document.head.appendChild(css);
const el=(t,id,cls)=>{const e=document.createElement(t);if(id)e.id=id;if(cls)e.className=cls;return e};
const fab=el("button","bot-fab");fab.textContent="💬";fab.setAttribute("aria-label","Open ECG help chat");
const box=el("div","bot-box");box.innerHTML='<div id="bot-head"><div>ECG Help Bot<small>ECG questions &amp; site problems only</small></div><span id="bot-x" style="cursor:pointer">✕</span></div><div id="bot-msgs"></div><div id="bot-chips"></div><form id="bot-form"><input id="bot-in" placeholder="Ask about ECG or a problem…" autocomplete="off"><button id="bot-send">Send</button></form>';
document.body.append(fab,box);
const msgs=box.querySelector("#bot-msgs"),inp=box.querySelector("#bot-in");
const add=(t,c)=>{const d=el("div",null,"bm "+c);d.textContent=t;msgs.appendChild(d);msgs.scrollTop=msgs.scrollHeight};
const norm=s=>" "+s.toLowerCase().replace(/[^a-z0-9\- ]/g," ").replace(/\s+/g," ").trim()+" ";
function answer(q){const n=norm(q);let best=null,bs=0;
 KB.forEach(([keys,a])=>{let s=0;keys.forEach(k=>{if(n.includes(" "+k+" ")||(k.length>4&&n.includes(k)))s+=1+k.split(" ").length});if(s>bs){bs=s;best=a}});
 return bs>=2?best:"I can only help with ECG topics (waves, rhythms, BPM, classes, filtering, metrics) and with problems on this site. Try rephrasing, or ask about one of the suggestions below."}
function ask(q){q=q.trim();if(!q)return;add(q,"u");setTimeout(()=>add(answer(q),"b"),250)}
fab.onclick=()=>{box.classList.toggle("open");if(!msgs.children.length)add("Hi! I answer questions about ECG and help with any problem on this site. English only.","b")};
box.querySelector("#bot-x").onclick=()=>box.classList.remove("open");
box.querySelector("#bot-form").onsubmit=e=>{e.preventDefault();ask(inp.value);inp.value=""};
const chips=box.querySelector("#bot-chips");["What is a QRS complex?","Why is my BPM wrong?","What do N, S, V mean?","Report a bug"].forEach(t=>{const b=el("button");b.type="button";b.textContent=t;b.onclick=()=>ask(t);chips.appendChild(b)});
})();
