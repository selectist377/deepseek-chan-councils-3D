'use strict';
// 原料罐和空勺共用同一条加料指令。保留原料按钮，连续点同一个罐子时不会点到被换掉的节点。
const TeaControls=(()=>{
  const lastHint=new WeakMap();
  const raw=el=>window.DeepseaLang?.raw(el)??el?.textContent;
  function bind(area){
    const recipe=area.querySelector('.tea-state'),cup=area.querySelector('.tea-cup');
    const jars=Array.from(area.querySelectorAll('.tea-goods button.jar'));
    if(!recipe||!cup||jars.length!==4)return;
    const title=raw(area.querySelector('.tea-order h3'));
    const hint=area.querySelector('[data-v="hint"]');
    if(!hint)return;
    const slots=Array.from(cup.children);
    let used=0;
    for(const [index,slot] of slots.entries()){
      if(slot.textContent!=='＋'){used++;continue}
      const select=document.createElement('select');
      select.setAttribute('aria-label','第 '+(index+1)+' 勺，选择原料');
      select.append(new Option('请选择原料',''));
      for(const jar of jars){
        const text=raw(jar.querySelector('b'))+'　'+raw(jar.querySelector('small'));
        select.append(new Option(text,jar.dataset.v));
      }
      select.addEventListener('change',()=>{
        const jar=jars.find(el=>el.dataset.v===select.value);
        select.value='';
        if(jar?.isConnected&&!jar.disabled)jar.click();
      });
      slot.classList.add('empty-scoop');slot.append(select);
    }
    const rule=area.querySelector('.parlor-rule');
    rule.textContent='点原料罐或「＋」加满三勺，可以重复。送错或看配方，每次扣 10 分。';
    const wrong=/^(?:风味还差|已清杯)/.test(raw(recipe));
    let formula=raw(recipe).match(/用料\s*(.+)$/)?.[1];
    if(!hint.disabled)lastHint.delete(area);
    else if(formula)lastHint.set(area,{title,formula});
    else if(lastHint.get(area)?.title===title)formula=lastHint.get(area).formula;
    const ready=used===3&&area.querySelectorAll('.tea-values .exact').length===2;
    const help=wrong?'已清杯，再加三勺。':ready?'风味正好，可以送上茶。':used===3?'风味还没对上，可撤一勺。':used?'还差 '+(3-used)+' 勺。':'点下方原料罐，或点「＋」选原料。';
    recipe.textContent=help+(formula?'配方　'+formula:'');
    recipe.classList.toggle('matched',ready);
    if(formula)hint.textContent='已看配方';
  }
  function update(area,html){
    const current=area.querySelector('.tea-order h3');
    if(!current)return false;
    const next=document.createElement('template');
    next.innerHTML=html;
    if(raw(current)!==next.content.querySelector('.tea-order h3')?.textContent)return false;
    for(const selector of ['.tea-cup','.tea-values','.tea-state']){
      const el=area.querySelector(selector);
      el.replaceChildren(...next.content.querySelector(selector).childNodes);
    }
    for(const button of next.content.querySelectorAll('.tea-actions button,.tea-goods button')){
      const el=area.querySelector('[data-v="'+button.dataset.v+'"]');
      el.disabled=button.disabled;
    }
    bind(area);
    return true;
  }
  return {bind,update};
})();
