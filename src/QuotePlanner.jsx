import React,{useEffect,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,MapPin,CalendarDays,Plus,Minus,Camera,Film,Heart,Clock3} from 'lucide-react';

const DRAFT_KEY='atelier-coverage-plan-v1';
const DEFAULT_PLAN={step:0,occasion:'Wedding',eventDate:'',city:'Hyderabad',venue:'',days:1,functions:['Wedding'],collectionId:'',extras:[],name:'',email:'',phone:'',notes:''};
const FUNCTIONS=['Engagement','Haldi','Mehendi','Sangeet','Wedding','Reception','Pre-wedding','Post-wedding','Other'];

function readDraft(){
 try{
  const saved=JSON.parse(sessionStorage.getItem(DRAFT_KEY)||'{}');
  return {...DEFAULT_PLAN,...saved,step:0,name:'',email:'',phone:'',notes:''};
 }catch{return DEFAULT_PLAN}
}

export default function QuotePlanner({supabase,serviceCatalog,defaultPackages,money}){
 const [plan,setPlan]=useState(readDraft);
 const [packages,setPackages]=useState(defaultPackages);
 const [rates,setRates]=useState(Object.fromEntries(serviceCatalog.flatMap(group=>group.items.map(([label])=>[label,0]))));
 const [sending,setSending]=useState(false),[errorMessage,setErrorMessage]=useState(''),[complete,setComplete]=useState(false),[reference,setReference]=useState('');
 const update=(key,value)=>setPlan(current=>({...current,[key]:value}));

 useEffect(()=>{
  let active=true;
  supabase.from('packages').select('*').eq('active',true).order('sort_order').then(({data,error})=>{
   if(!active)return;
   if(error)console.error('Coverage collections could not be loaded',error);
   else if(data?.length)setPackages(data);
  }).catch(error=>console.error('Coverage collection request failed',error));
  supabase.from('site_settings').select('value').eq('key','service_rates').maybeSingle().then(({data,error})=>{
   if(!active)return;
   if(error)console.error('Coverage rates could not be loaded',error);
   else if(data?.value)setRates(current=>({...current,...data.value}));
  }).catch(error=>console.error('Coverage rates request failed',error));
  return()=>{active=false};
 },[supabase]);

 useEffect(()=>{
  try{sessionStorage.setItem(DRAFT_KEY,JSON.stringify({step:plan.step,occasion:plan.occasion,eventDate:plan.eventDate,city:plan.city,days:plan.days,functions:plan.functions,collectionId:plan.collectionId,extras:plan.extras}))}catch(error){console.error('Coverage plan could not be saved for this session',error)}
 },[plan.step,plan.occasion,plan.eventDate,plan.city,plan.days,plan.functions,plan.collectionId,plan.extras]);

 const collection=packages.find(item=>String(item.id)===String(plan.collectionId));
 const chosenExtras=plan.extras.map(item=>({...item,rate:Number(rates[item.label])||0}));
 const pricedExtras=chosenExtras.reduce((sum,item)=>sum+item.rate*item.qty,0);
 const collectionDays=Math.max(1,Number(collection?.days)||1);
 const collectionTotal=collection?Math.ceil(plan.days/collectionDays)*(Number(collection.price)||0):0;
 const total=collectionTotal+pricedExtras;
 const pendingExtras=chosenExtras.filter(item=>item.rate<=0);
 const steps=['Your plans','A starting point','The details','Send your request'];
 const toggleFunction=name=>update('functions',plan.functions.includes(name)?plan.functions.filter(item=>item!==name):[...plan.functions,name]);
 const addExtra=(label,unit)=>{
  if(plan.extras.some(item=>item.label===label))return;
  update('extras',[...plan.extras,{label,unit,qty:1}]);
 };
 const removeExtra=label=>update('extras',plan.extras.filter(item=>item.label!==label));
 const changeQty=(label,amount)=>update('extras',plan.extras.map(item=>item.label===label?{...item,qty:Math.max(1,Math.min(99,item.qty+amount))}:item));
 const next=()=>{
  setErrorMessage('');
  if(plan.step===0&&(!plan.city.trim()||plan.functions.length===0)){
   setErrorMessage('Add a city and choose at least one part of the celebration.');
   return;
  }
  if(plan.step===1&&!plan.collectionId){
   setErrorMessage('Choose a collection or select “Help me decide”.');
   return;
  }
  update('step',Math.min(3,plan.step+1));
  document.getElementById('main-content')?.scrollIntoView({behavior:'smooth',block:'start'});
 };
 const back=()=>{setErrorMessage('');update('step',Math.max(0,plan.step-1));document.getElementById('main-content')?.scrollIntoView({behavior:'smooth',block:'start'})};
 const submit=async event=>{
  event.preventDefault();
  if(sending)return;
  setSending(true);setErrorMessage('');
  const id='ATL-REQ-'+new Date().toISOString().slice(0,10).replaceAll('-','')+'-'+Math.random().toString(36).slice(2,6).toUpperCase();
  const lines=chosenExtras.map(item=>({label:item.label,unit:item.unit,qty:item.qty,rate:item.rate,amount:item.rate*item.qty,ratePending:item.rate<=0}));
  const details={
   source:'website_builder',reference:id,occasion:plan.occasion,eventDate:plan.eventDate||null,city:plan.city.trim(),venue:plan.venue.trim(),days:plan.days,
   functions:plan.functions,collection:collection?{name:collection.name,price:collectionTotal,startingPrice:Number(collection.price)||0,daysIncluded:collectionDays}:null,
   lines,estimateTotal:total,estimateNeedsReview:pendingExtras.length>0||!collection||collectionTotal<=0,
   notes:plan.notes.trim(),name:plan.name.trim(),email:plan.email.trim(),phone:plan.phone.trim()
  };
  const notes=[
   `Event date: ${plan.eventDate||'To be confirmed'}`,
   `City: ${plan.city.trim()}`,
   plan.venue.trim()?`Venue: ${plan.venue.trim()}`:'',
   `Functions: ${plan.functions.join(', ')}`,
   plan.notes.trim()?`Client notes: ${plan.notes.trim()}`:''
  ].filter(Boolean).join('\n');
  try{
   const {error}=await supabase.from('enquiries').insert({
    customer_id:null,name:plan.name.trim(),email:plan.email.trim(),phone:plan.phone.trim(),event_type:plan.occasion,
    event_days:plan.days,package_id:null,estimated_total:total,notes,quote_details:details,status:'new'
   });
   if(error)throw error;
   setReference(id);setComplete(true);
   try{sessionStorage.removeItem(DRAFT_KEY)}catch{}
  }catch(error){
   console.error('Customer coverage request could not be saved',error);
   setErrorMessage('We couldn’t send your request just now. Please try again in a moment.');
  }finally{setSending(false)}
 };

 if(complete)return <main id="main-content" className="planner-page"><div className="planner-success"><span className="planner-success-mark"><Check size={24}/></span><span className="eyebrow">REQUEST RECEIVED</span><h1>Your celebration is on our list.</h1><p>Thanks, {plan.name.trim()}. The studio will review your coverage and contact you using the details you shared.</p><div className="planner-reference"><span>REFERENCE</span><strong>{reference}</strong></div><a className="btn btn-dark" href="/">Return to Atelier <ArrowRight size={16}/></a></div></main>;

 return <main id="main-content" className="planner-page">
  <div className="planner-heading"><span className="eyebrow">ATELIER · COVERAGE PLANNER</span><h1>Shape the coverage<br/><em>around your day.</em></h1><p>Choose what matters to you. We’ll prepare a thoughtful estimate and confirm the details with you.</p></div>
  <nav className="planner-progress" aria-label="Coverage planner progress">
   {steps.map((label,index)=><div key={label} className={'planner-progress-step '+(index===plan.step?'current':index<plan.step?'complete':'')} aria-current={index===plan.step?'step':undefined}>
    <span>{index<plan.step?<Check size={13}/>:`0${index+1}`}</span><small>{label}</small>
   </div>)}
  </nav>
  <div className="planner-layout">
   <section className="planner-workspace" aria-live="polite">
    {plan.step===0&&<section className="planner-step">
     <div className="planner-step-heading"><span>01 / THE OCCASION</span><h2>What are you celebrating?</h2><p>A few starting details help us plan the right team and coverage.</p></div>
     <div className="planner-field-grid">
      <label className="planner-field">Occasion<select value={plan.occasion} onChange={event=>update('occasion',event.target.value)}>{['Wedding','Engagement','Pre-wedding','Reception','Birthday','Family celebration','Corporate event','Other'].map(option=><option key={option}>{option}</option>)}</select></label>
      <label className="planner-field">Date <span>Optional if still deciding</span><input type="date" min={new Date().toISOString().slice(0,10)} value={plan.eventDate} onChange={event=>update('eventDate',event.target.value)}/></label>
      <label className="planner-field">City or area<input required maxLength="100" value={plan.city} onChange={event=>update('city',event.target.value)} placeholder="Where is the celebration?"/></label>
      <label className="planner-field">Venue <span>Optional</span><input maxLength="120" value={plan.venue} onChange={event=>update('venue',event.target.value)} placeholder="Venue, if you have one"/></label>
     </div>
     <div className="planner-inline-control"><div><strong>How many coverage days?</strong><span>We can refine the schedule with you later.</span></div><div className="planner-counter"><button type="button" aria-label="Remove one coverage day" onClick={()=>update('days',Math.max(1,plan.days-1))}><Minus size={15}/></button><strong>{plan.days}</strong><span>{plan.days===1?'day':'days'}</span><button type="button" aria-label="Add one coverage day" onClick={()=>update('days',Math.min(30,plan.days+1))}><Plus size={15}/></button></div></div>
     <fieldset className="planner-functions"><legend>Parts of the celebration</legend><p>Select everything you’d like us to cover.</p><div>{FUNCTIONS.map(name=><button key={name} type="button" className={plan.functions.includes(name)?'selected':''} aria-pressed={plan.functions.includes(name)} onClick={()=>toggleFunction(name)}>{plan.functions.includes(name)&&<Check size={13}/>} {name}</button>)}</div></fieldset>
    </section>}
    {plan.step===1&&<section className="planner-step">
     <div className="planner-step-heading"><span>02 / A PLACE TO BEGIN</span><h2>Choose a collection.</h2><p>Pick the closest fit. The studio can tailor the coverage after reviewing your plans.</p></div>
     <div className="planner-collections">
      {packages.map((item,index)=><button type="button" key={item.id||item.name} onClick={()=>update('collectionId',String(item.id))} className={'planner-collection '+(String(plan.collectionId)===String(item.id)?'selected':'')} aria-pressed={String(plan.collectionId)===String(item.id)}>
       <span className="planner-collection-top">COLLECTION 0{index+1}{item.featured?' · STUDIO FAVOURITE':''}</span><strong>{item.name}</strong><span>{item.tag||'A considered starting point for your day.'}</span><b>{Number(item.price)>0? <>{money(item.price)} <small>starting</small></>:'Price confirmed by studio'}</b><span className="planner-collection-points">{(item.features||[]).slice(0,4).join(' · ')}</span>{String(plan.collectionId)===String(item.id)&&<span className="planner-check"><Check size={14}/></span>}
      </button>)}
      <button type="button" className={'planner-collection planner-flexible '+(plan.collectionId==='help-me-decide'?'selected':'')} onClick={()=>update('collectionId','help-me-decide')} aria-pressed={plan.collectionId==='help-me-decide'}>
       <span className="planner-collection-top">A PERSONAL RECOMMENDATION</span><strong>Help me decide</strong><span>Share your plans first and let the studio suggest a collection.</span><b>Tailored after review</b>{plan.collectionId==='help-me-decide'&&<span className="planner-check"><Check size={14}/></span>}
      </button>
     </div>
    </section>}
    {plan.step===2&&<section className="planner-step">
     <div className="planner-step-heading"><span>03 / MAKE IT YOURS</span><h2>What would you like included?</h2><p>Add any finishing touches. Items without a saved studio rate will be confirmed before we send a final quote.</p></div>
     <div className="planner-added-items">
      {chosenExtras.length===0?<p className="planner-no-extras">No additions yet. Your collection is a good starting point.</p>:chosenExtras.map(item=><div key={item.label}><span><strong>{item.label}</strong><small>{item.rate>0?`${money(item.rate)} ${item.unit}`:'Price confirmed by studio'}</small></span><div className="planner-counter planner-counter-small"><button type="button" aria-label={`Remove one ${item.label}`} onClick={()=>changeQty(item.label,-1)}><Minus size={13}/></button><strong>{item.qty}</strong><button type="button" aria-label={`Add one ${item.label}`} onClick={()=>changeQty(item.label,1)}><Plus size={13}/></button><button type="button" className="planner-remove" aria-label={`Remove ${item.label}`} onClick={()=>removeExtra(item.label)}>Remove</button></div></div>)}
     </div>
     <div className="planner-service-groups">{serviceCatalog.map((group,index)=><details key={group.category} open={index===0}>
      <summary><span>{group.category}</span><small>{group.items.length} options</small></summary>
      <div className="planner-service-list">{group.items.map(([label,unit])=>{
       const added=plan.extras.some(item=>item.label===label),rate=Number(rates[label])||0;
       return <div key={label}><span><strong>{label}</strong><small>{rate>0?`${money(rate)} ${unit}`:'Price confirmed by studio'}</small></span><button type="button" aria-pressed={added} disabled={added} onClick={()=>addExtra(label,unit)}>{added?<><Check size={14}/> Added</>:<><Plus size={14}/> Add</>}</button></div>
      })}</div>
     </details>)}</div>
    </section>}
    {plan.step===3&&<section className="planner-step">
     <div className="planner-step-heading"><span>04 / YOUR CONTACT DETAILS</span><h2>Let’s continue the conversation.</h2><p>Send your plan to the studio. This is a request for an estimate, not a booking or final price.</p></div>
     <form className="planner-contact-form" onSubmit={submit}>
      <div className="planner-field-grid"><label className="planner-field">Your name<input required minLength="2" maxLength="100" value={plan.name} onChange={event=>update('name',event.target.value)} autoComplete="name"/></label>
       <label className="planner-field">Email address<input required type="email" maxLength="254" value={plan.email} onChange={event=>update('email',event.target.value)} autoComplete="email"/></label>
       <label className="planner-field">Phone number<input required type="tel" minLength="7" maxLength="24" value={plan.phone} onChange={event=>update('phone',event.target.value)} autoComplete="tel" placeholder="+91"/></label>
       <label className="planner-field planner-field-wide">Anything else we should know?<textarea maxLength="1500" rows="4" value={plan.notes} onChange={event=>update('notes',event.target.value)} placeholder="A rough schedule, a moment you want us to look out for, or any questions…"/></label>
      </div>
      <p className="planner-consent"><Heart size={15}/> Your details are used to respond to this coverage request.</p>
      {errorMessage&&<p className="notice" role="alert">{errorMessage}</p>}
      <div className="planner-actions"><button type="button" className="btn btn-outline" onClick={back}><ArrowLeft size={15}/> Back</button><button type="submit" className="btn btn-dark" disabled={sending}>{sending?'Sending request…':'Send my coverage request'} <ArrowRight size={15}/></button></div>
     </form>
    </section>}
    {plan.step<3&&<div className="planner-footer-actions">{plan.step>0&&<button type="button" className="btn btn-outline" onClick={back}><ArrowLeft size={15}/> Back</button>}<span>{errorMessage&&<span className="planner-validation" role="alert">{errorMessage}</span>}</span><button type="button" className="btn btn-dark" onClick={next}>Continue <ArrowRight size={15}/></button></div>}
   </section>
   <aside className="planner-summary" aria-label="Live coverage summary">
    <div className="planner-summary-top"><span className="eyebrow">YOUR PLAN SO FAR</span><h2>Coverage overview</h2><p>{plan.occasion}{plan.eventDate?` · ${new Date(plan.eventDate+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}`:''}</p></div>
    <div className="planner-summary-meta"><span><MapPin size={14}/>{plan.city||'City to be confirmed'}</span><span><CalendarDays size={14}/>{plan.days} {plan.days===1?'day':'days'} · {plan.functions.length} {plan.functions.length===1?'function':'functions'}</span></div>
    <div className="planner-summary-lines">
     <div><span>{collection?.name|| (plan.collectionId==='help-me-decide'?'Collection recommendation':'Choose a collection')}</span><strong>{collectionTotal>0?money(collectionTotal):collection?'Confirm':'—'}</strong></div>
     {chosenExtras.map(item=><div key={item.label}><span>{item.label} × {item.qty}</span><strong>{item.rate>0?money(item.rate*item.qty):'Confirm'}</strong></div>)}
    </div>
    <div className="planner-summary-total"><span>ESTIMATED TOTAL</span><strong>{total>0?money(total):'To be confirmed'}</strong></div>
    <p className="planner-summary-note">{pendingExtras.length||!collection?'Some selections need a studio rate or recommendation. We’ll confirm the final scope and price with you.':'An initial estimate based on your selections. Final pricing is confirmed by the studio.'}</p>
    <div className="planner-summary-reassurance"><Clock3 size={15}/><span>No payment required to send a request.</span></div>
    <div className="planner-summary-icons"><span><Camera size={15}/> Thoughtful coverage</span><span><Film size={15}/> Films & keepsakes</span></div>
   </aside>
  </div>
 </main>;
}
