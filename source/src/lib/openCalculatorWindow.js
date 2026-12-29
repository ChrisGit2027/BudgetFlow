// Opens a small, self-contained basic calculator in a new browser window.
const CALCULATOR_HTML = `<!DOCTYPE html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Calculator</title>
<style>
  *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
  body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f1f5f9;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
  .calc{position:relative;width:100%;max-width:338px;padding:13px;background:#0f172a;border-radius:18px}
  .close{position:absolute;top:8px;right:8px;width:34px;height:34px;border-radius:50%;font-size:18px;line-height:1;padding:0;background:#be123c}
  .screen{background:#1e293b;border-radius:10px;padding:8px 13px;margin:29px 0 10px;text-align:right;color:#fff;min-height:83px;display:flex;flex-direction:column;justify-content:flex-end}
  .expr{font-size:16px;color:#94a3b8;min-height:20px;word-break:break-all}
  .val{font-size:34px;font-weight:600;word-break:break-all}
  .keys{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}
  button{height:55px;border:0;border-radius:10px;font-size:22px;font-weight:500;cursor:pointer;background:#334155;color:#fff}
  button:active{filter:brightness(1.25)}
  .op{background:#1e3a8a}.fn{background:#475569}.eq{background:#059669}
</style></head><body>
<div class="calc">
  <button class="close" id="close" aria-label="Close calculator" title="Close">✕</button>
  <div class="screen"><div class="expr" id="expr"></div><div class="val" id="val">0</div></div>
  <div class="keys">
    <button class="fn" data-k="C">C</button><button class="fn" data-k="back">⌫</button><button class="fn" data-k="%">%</button><button class="op" data-k="/">÷</button>
    <button data-k="7">7</button><button data-k="8">8</button><button data-k="9">9</button><button class="op" data-k="*">×</button>
    <button data-k="4">4</button><button data-k="5">5</button><button data-k="6">6</button><button class="op" data-k="-">−</button>
    <button data-k="1">1</button><button data-k="2">2</button><button data-k="3">3</button><button class="op" data-k="+">+</button>
    <button data-k="neg">±</button><button data-k="0">0</button><button data-k=".">.</button><button class="eq" data-k="=">=</button>
  </div>
</div>
<script>
(function(){
  var cur='0', prev=null, op=null, fresh=false, err=false;
  var SYM={'+':'+','-':'−','*':'×','/':'÷'};
  var valEl=document.getElementById('val'), exprEl=document.getElementById('expr');
  function fmt(s){ if(err) return 'Error'; return s; }
  function show(){ valEl.textContent=fmt(cur); exprEl.textContent = prev!==null&&op ? prev+' '+SYM[op] : ''; }
  function num(x){ return parseFloat(x); }
  function clean(n){ if(!isFinite(n)){err=true;return '0';} return String(parseFloat(n.toPrecision(12))); }
  function calc(a,b,o){ a=num(a); b=num(b);
    if(o==='+')return clean(a+b); if(o==='-')return clean(a-b); if(o==='*')return clean(a*b);
    if(o==='/'){ if(b===0){err=true;return '0';} return clean(a/b); } return String(b); }
  function press(k){
    if(err && k!=='C'){ return; }
    if(/^[0-9]$/.test(k)){ cur = (fresh||cur==='0') ? k : cur+k; fresh=false; }
    else if(k==='.'){ if(fresh){cur='0.';fresh=false;} else if(cur.indexOf('.')<0){cur+='.';} }
    else if(k==='C'){ cur='0';prev=null;op=null;fresh=false;err=false; }
    else if(k==='back'){ if(!fresh){ cur = cur.length>1 ? cur.slice(0,-1) : '0'; if(cur==='-')cur='0'; } }
    else if(k==='neg'){ if(cur!=='0'){ cur = cur.charAt(0)==='-' ? cur.slice(1) : '-'+cur; } }
    else if(k==='%'){ cur = clean(num(cur)/100); fresh=true; }
    else if(k==='='){ if(op!==null&&prev!==null){ cur=calc(prev,cur,op); prev=null; op=null; fresh=true; } }
    else { // + - * /
      if(op!==null&&prev!==null&&!fresh){ cur=calc(prev,cur,op); }
      prev=cur; op=k; fresh=true;
    }
    show();
  }
  document.querySelector('.keys').addEventListener('click',function(e){ var b=e.target.closest('button'); if(b)press(b.getAttribute('data-k')); });
  document.addEventListener('keydown',function(e){
    var k=e.key;
    if(/^[0-9.]$/.test(k)||'+-*/%'.indexOf(k)>=0&&k.length===1){press(k);e.preventDefault();}
    else if(k==='Enter'||k==='='){press('=');e.preventDefault();}
    else if(k==='Backspace'){press('back');}
    else if(k==='Escape'||k==='Delete'){press('C');}
  });
  document.getElementById('close').addEventListener('click',function(){ window.close(); });
  show();
})();
</script></body></html>`;

export function openCalculatorWindow() {
  const win = window.open('', 'budgetflow-calculator', 'width=377,height=520,resizable=yes,scrollbars=no');
  if (!win) {
    alert('Your browser blocked the calculator window. Please allow pop-ups for this site and try again.');
    return;
  }
  win.document.open();
  win.document.write(CALCULATOR_HTML);
  win.document.close();
  win.focus();
}