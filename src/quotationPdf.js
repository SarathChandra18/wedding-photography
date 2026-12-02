import {jsPDF} from 'jspdf';

const PAGE_WIDTH=210;
const PAGE_HEIGHT=297;
const CONTENT_LEFT=22;
const CONTENT_RIGHT=188;
const CONTENT_WIDTH=CONTENT_RIGHT-CONTENT_LEFT;
const BODY_BOTTOM=263;
const BODY_TOP=64;

const palette={ink:[42,39,34],gold:[157,126,79],muted:[112,106,97],pale:[246,243,237],rule:[226,220,210],white:[255,255,255]};
const formatMoney=value=>'INR '+Number(value||0).toLocaleString('en-IN',{maximumFractionDigits:0});
const clean=value=>String(value??'').trim();

export function makeQuotationPdf(quote){
 const doc=new jsPDF({unit:'mm',format:'a4'});
 const {ink,gold,muted,pale,rule,white}=palette;
 let page=1;
 let y=BODY_TOP;

 const frame=()=>{
  doc.setDrawColor(...gold);doc.setLineWidth(.65);doc.rect(11,11,PAGE_WIDTH-22,PAGE_HEIGHT-22);
  doc.setDrawColor(...rule);doc.setLineWidth(.2);doc.rect(14,14,PAGE_WIDTH-28,PAGE_HEIGHT-28);
 };
 const header=()=>{
  frame();
  doc.setTextColor(...ink);doc.setFont('times','bold');doc.setFontSize(21);doc.text('ATELIER',22,27);
  doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(...gold);doc.text('P H O T O G R A P H Y',22,33);
  doc.setFontSize(8);doc.setTextColor(...muted);doc.text('WEDDING PHOTOGRAPHY  |  FILMS',188,25,{align:'right'});doc.text('HYDERABAD, INDIA',188,31,{align:'right'});
  doc.setDrawColor(...gold);doc.setLineWidth(.45);doc.line(22,39,188,39);
  doc.setTextColor(...ink);doc.setFont('times','bold');doc.setFontSize(16);doc.text('QUOTATION',22,51);
  doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...muted);
  doc.text('REF  '+clean(quote.reference),188,48,{align:'right'});
  doc.text('DATE  '+new Date().toLocaleDateString('en-IN'),188,54,{align:'right'});
 };
 const footer=()=>{
  doc.setDrawColor(...gold);doc.setLineWidth(.4);doc.line(22,271,188,271);
  doc.setFont('helvetica','normal');doc.setFontSize(7.5);doc.setTextColor(...muted);
  doc.text('ATELIER PHOTOGRAPHY  |  HYDERABAD',22,278);
  doc.text('Thank you for considering our studio.',105,278,{align:'center'});
  doc.text('PAGE '+page,188,278,{align:'right'});
 };
 const nextPage=()=>{footer();doc.addPage();page++;header();y=BODY_TOP;};
 const ensure=(height,repeatTable=false)=>{
  if(y+height>BODY_BOTTOM){nextPage();if(repeatTable)drawTableHead();}
 };
 const sectionTitle=label=>{
  ensure(14);doc.setTextColor(...ink);doc.setFont('times','bold');doc.setFontSize(12);doc.text(label,22,y);
  y+=4;doc.setDrawColor(...rule);doc.setLineWidth(.25);doc.line(22,y,188,y);y+=7;
 };

 header();
 // Contact and event information expands vertically for long names and details.
 const leftName=doc.splitTextToSize(clean(quote.name)||'Client',76);
 const leftEmail=doc.splitTextToSize(clean(quote.email),76);
 const leftPhone=doc.splitTextToSize(clean(quote.phone),76);
 const eventLines=doc.splitTextToSize('Occasion: '+(clean(quote.event)||'Celebration'),70);
 const coverageLines=doc.splitTextToSize('Coverage: '+String(quote.days||1)+' day(s)',70);
 const functionLines=doc.splitTextToSize('Functions: '+((quote.functions||[]).join(', ')||'As discussed'),70);
 const leftHeight=leftName.length*5+leftEmail.length*4+leftPhone.length*4;
 const rightHeight=(eventLines.length+coverageLines.length+functionLines.length)*4.2;
 const cardHeight=Math.max(35,14+Math.max(leftHeight,rightHeight)+3);
 ensure(cardHeight+10);
 doc.setFillColor(...pale);doc.roundedRect(22,y,CONTENT_WIDTH,cardHeight,1.5,1.5,'F');
 doc.setFont('helvetica','bold');doc.setFontSize(7);doc.setTextColor(...gold);
 doc.text('PREPARED FOR',28,y+7);doc.text('EVENT DETAILS',112,y+7);
 let leftY=y+15;
 doc.setFont('times','bold');doc.setFontSize(12);doc.setTextColor(...ink);doc.text(leftName,28,leftY);leftY+=leftName.length*5;
 doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...muted);
 if(leftEmail.length){doc.text(leftEmail,28,leftY);leftY+=leftEmail.length*4;}
 if(leftPhone.length)doc.text(leftPhone,28,leftY);
 let rightY=y+15;
 doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...ink);
 for(const lines of [eventLines,coverageLines,functionLines]){doc.text(lines,112,rightY);rightY+=lines.length*4.2;}
 y+=cardHeight+10;

 sectionTitle('SERVICES & INVESTMENT');
 const columns={service:26,quantity:119,rate:153,amount:184};
 const drawTableHead=()=>{
  doc.setFillColor(...pale);doc.rect(22,y,CONTENT_WIDTH,9,'F');
  doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(...muted);
  doc.text('SERVICE / DELIVERABLE',columns.service,y+5.8);
  doc.text('QTY',columns.quantity,y+5.8,{align:'center'});
  doc.text('RATE',columns.rate,y+5.8,{align:'right'});
  doc.text('AMOUNT',columns.amount,y+5.8,{align:'right'});
  y+=12;
 };
 drawTableHead();
 const rows=(quote.lines||[]).filter(row=>clean(row.label));
 for(const row of rows){
  const labelLines=doc.splitTextToSize(clean(row.label)||'Service',78);
  const detailLines=clean(row.unit)?doc.splitTextToSize(clean(row.unit),78):[];
  const labelHeight=labelLines.length*4.2;
  const detailHeight=detailLines.length*3.4;
  const rowHeight=Math.max(11,labelHeight+detailHeight+3);
  ensure(rowHeight,true);
  const baseline=y+4.5;
  doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(...ink);doc.text(labelLines,columns.service,baseline);
  if(detailLines.length){doc.setFontSize(7);doc.setTextColor(...muted);doc.text(detailLines,columns.service,baseline+labelHeight);}
  doc.setFontSize(8);doc.setTextColor(...ink);doc.text(String(row.qty??1),columns.quantity,baseline,{align:'center'});
  doc.text(formatMoney(row.rate),columns.rate,baseline,{align:'right'});
  doc.setFont('helvetica','bold');doc.text(formatMoney(row.amount??Number(row.qty||0)*Number(row.rate||0)),columns.amount,baseline,{align:'right'});
  y+=rowHeight;doc.setDrawColor(...rule);doc.setLineWidth(.2);doc.line(22,y,188,y);
 }

 const totalsRows=1+(Number(quote.discount)>0?1:0)+(Number(quote.tax)>0?1:0);
 const hasAdvance=Number(quote.advance)>0;
 ensure(totalsRows*7+17+(hasAdvance?16:0)+4);
 y+=4;
 const totalRow=(label,value,bold=false)=>{
  doc.setFont('helvetica',bold?'bold':'normal');doc.setFontSize(bold?9:8.5);doc.setTextColor(...(bold?ink:muted));doc.text(label,137,y,{align:'right'});
  doc.setTextColor(...ink);doc.text(formatMoney(value),184,y,{align:'right'});y+=7;
 };
 totalRow('Subtotal',quote.subtotal);
 if(Number(quote.discount)>0)totalRow('Discount',-Number(quote.discount));
 if(Number(quote.tax)>0)totalRow('GST / additional charges',quote.tax);
 doc.setFillColor(...ink);doc.roundedRect(116,y-4,72,13,1,1,'F');
 doc.setFont('times','bold');doc.setFontSize(11);doc.setTextColor(...white);doc.text('TOTAL',122,y+4);doc.text(formatMoney(quote.total),183,y+4,{align:'right'});y+=17;
 if(hasAdvance){
  doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(...muted);doc.text('Advance received',137,y,{align:'right'});
  doc.setTextColor(...ink);doc.text(formatMoney(quote.advance),184,y,{align:'right'});y+=7;
  doc.setFont('helvetica','bold');doc.setTextColor(...ink);doc.text('Balance payable',137,y,{align:'right'});doc.text(formatMoney(quote.balance),184,y,{align:'right'});y+=9;
 }

 if(clean(quote.notes)){
  const noteLines=doc.splitTextToSize(clean(quote.notes),CONTENT_WIDTH);
  ensure(14+noteLines.length*4+8);
  sectionTitle('NOTES & AGREED DETAILS');
  doc.setFont('helvetica','normal');doc.setFontSize(8.5);doc.setTextColor(...ink);doc.text(noteLines,22,y);y+=noteLines.length*4+8;
 }
 // Keep the closing and signature area together, away from the footer.
 ensure(51);
 doc.setFont('times','italic');doc.setFontSize(10);doc.setTextColor(...muted);doc.text('We would be honoured to tell your story.',22,y);y+=12;
 doc.setFont('helvetica','bold');doc.setFontSize(7.5);doc.setTextColor(...ink);doc.text('FOR ATELIER PHOTOGRAPHY',22,y);doc.text('CLIENT ACCEPTANCE',125,y);
 doc.setDrawColor(...gold);doc.line(22,y+17,82,y+17);doc.line(125,y+17,185,y+17);
 doc.setFont('helvetica','normal');doc.setFontSize(7);doc.setTextColor(...muted);doc.text('Authorized signature',22,y+22);doc.text('Name / signature / date',125,y+22);
 footer();
 return doc;
}

