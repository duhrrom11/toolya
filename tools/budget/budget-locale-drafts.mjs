// Bind only application-owned text/attributes. Never traverse or translate user values.
export function budgetLocaleBindings(root,locale){
 root.setAttribute('data-tool-locale-managed','');
 const bindings=new Map();
 let serial=0;
 function bind(node,key,read,write){
  let fields=bindings.get(node);
  if(!fields){fields=new Map();bindings.set(node,fields);}
  const update=()=>write(read());
  fields.set(key,update);update();return node;
 }
 const textNodes=new WeakMap();
 function text(node,read){
  let child=textNodes.get(node);
  if(!child||child.parentNode!==node){child=document.createTextNode('');node.prepend(child);textNodes.set(node,child);}
  return bind(node,'text',read,v=>{child.nodeValue=String(v??'');});
 }
 const attr=(node,key,read)=>bind(node,key,read,v=>node.setAttribute(key,String(v??'')));
 const el=(tag,value)=>{const node=document.createElement(tag);if(typeof value==='function')text(node,value);else if(value!=null)node.textContent=value;return node;};
 function refresh(){
  for(const [node,fields] of bindings){
   if(node!==root&&!root.contains(node)){bindings.delete(node);continue;}
   for(const update of fields.values())update();
  }
 }
 function clear(){bindings.clear();}
 function field(label,node){
  const wrapper=el('label'),caption=el('span',label);
  caption.id=root.id+'-locale-field-'+(++serial);
  if(!node.hasAttribute('aria-label')&&!node.hasAttribute('aria-labelledby'))node.setAttribute('aria-labelledby',caption.id);
  wrapper.className='block space-y-1';node.className='w-full border rounded-lg p-2';
  wrapper.append(caption,node);return wrapper;
 }
 // A nonempty draft retains its original syntax; clear it to adopt the current locale.
 function draft(input,{hint=true,example=(format)=>format==='en'?'1,234.56':'1.234,56'}={}){
  let format=locale();
  const refreshFormat=()=>{if(!input.value)format=locale();return format;};
  input.addEventListener('input',refreshFormat);
  const note=hint?el('small',()=>{refreshFormat();return (locale()==='en'?'Input format: ':'Eingabeformat: ')+example(format);}):null;
  if(note){note.id=root.id+'-locale-format-'+(++serial);input.setAttribute('aria-describedby',note.id);input.addEventListener('input',()=>{refreshFormat();const fields=bindings.get(note);fields?.get('text')?.();});}
  // Refresh even for controls without a visible numeric hint.
  bind(input,'draft-format',refreshFormat,()=>{});
  return {hint:note,format:refreshFormat,setFormat(value){format=value;},value:()=>input.value};
 }
 return {el,text,attr,field,refresh,clear,draft};
}
