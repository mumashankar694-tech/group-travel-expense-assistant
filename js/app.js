const $ = (id) => document.getElementById(id);
const STORAGE_KEY = "tripsplit-data-v1";
let state = loadState();

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && Array.isArray(saved.members) && Array.isArray(saved.expenses)) return saved;
  } catch (_) {}
  return { members: [], expenses: [] };
}
function save() { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); render(); }
function money(value) { return new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR"}).format(value); }
function escapeHTML(value) { return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function initials(name) { return name.trim().split(/\s+/).map(x=>x[0]).join("").slice(0,2).toUpperCase(); }

$("memberForm").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("memberName").value.trim();
  if (!name) return;
  if (state.members.some(m => m.name.toLowerCase() === name.toLowerCase())) {
    alert("That member is already in the group."); return;
  }
  state.members.push({id: crypto.randomUUID(), name});
  $("memberName").value = "";
  save();
});
$("expenseForm").addEventListener("submit", e => {
  e.preventDefault();
  const title = $("expenseTitle").value.trim();
  const amount = Number($("expenseAmount").value);
  const payerId = $("paidBy").value;
  const participantIds = [...document.querySelectorAll(".split-check:checked")].map(x=>x.value);
  if (!title || !Number.isFinite(amount) || amount <= 0 || !payerId || participantIds.length === 0) {
    $("formMessage").textContent = "Enter a valid expense, select who paid, and choose at least one person to split it with.";
    return;
  }
  state.expenses.unshift({id:crypto.randomUUID(), title, amount:Math.round(amount*100)/100,
    category:$("expenseCategory").value, payerId, participantIds, date:new Date().toISOString()});
  $("expenseForm").reset();
  $("formMessage").textContent = "";
  save();
});
$("selectAll").addEventListener("click",()=>document.querySelectorAll(".split-check").forEach(x=>x.checked=true));
$("clearAll").addEventListener("click",()=>document.querySelectorAll(".split-check").forEach(x=>x.checked=false));
$("resetBtn").addEventListener("click",()=>{
  if(confirm("Delete all members and expenses from this browser?")) { state={members:[],expenses:[]}; save(); }
});
$("exportBtn").addEventListener("click", exportCSV);

function render() {
  renderMembers(); renderFormOptions(); renderSummary(); renderSettlements(); renderExpenses();
}
function renderMembers() {
  $("memberCount").textContent=state.members.length;
  $("memberPill").textContent=`${state.members.length} ${state.members.length===1?"person":"people"}`;
  $("memberList").className="member-list"+(state.members.length?"":" empty-state");
  $("memberList").innerHTML=state.members.length?state.members.map(m=>`
    <span class="member-chip"><span class="avatar">${escapeHTML(initials(m.name))}</span>${escapeHTML(m.name)}
    <button class="remove-member" title="Remove ${escapeHTML(m.name)}" data-remove-member="${m.id}">×</button></span>`).join(""):"Add people to start tracking your trip.";
  document.querySelectorAll("[data-remove-member]").forEach(btn=>btn.addEventListener("click",()=>{
    const id=btn.dataset.removeMember;
    if(state.expenses.some(x=>x.payerId===id||x.participantIds.includes(id))){
      alert("This member is linked to an expense. Delete those expenses first, then remove the member.");return;
    }
    state.members=state.members.filter(m=>m.id!==id);save();
  }));
}
function renderFormOptions() {
  const previousPayer=$("paidBy").value;
  $("paidBy").innerHTML=state.members.length?'<option value="">Choose payer</option>'+state.members.map(m=>`<option value="${m.id}">${escapeHTML(m.name)}</option>`).join(""):'<option value="">Add a group member first</option>';
  if(state.members.some(m=>m.id===previousPayer)) $("paidBy").value=previousPayer;
  $("splitMembers").innerHTML=state.members.length?state.members.map(m=>`<label class="split-option"><input class="split-check" type="checkbox" value="${m.id}" checked> ${escapeHTML(m.name)}</label>`).join(""):'<span class="muted">Add members to choose who shares this expense.</span>';
}
function renderSummary() {
  const total=state.expenses.reduce((s,e)=>s+e.amount,0);
  $("totalSpend").textContent=money(total);
  $("expenseCount").textContent=state.expenses.length;
  $("averageSpend").textContent=money(state.members.length?total/state.members.length:0);
}
function calculateBalances() {
  const balances=Object.fromEntries(state.members.map(m=>[m.id,0]));
  state.expenses.forEach(e=>{
    if(!balances.hasOwnProperty(e.payerId))return;
    balances[e.payerId]+=e.amount;
    const share=e.amount/e.participantIds.length;
    e.participantIds.forEach(id=>{if(balances.hasOwnProperty(id))balances[id]-=share;});
  });
  return balances;
}
function calculateTransfers() {
  const balances=calculateBalances();
  const debtors=[], creditors=[];
  Object.entries(balances).forEach(([id,b])=>{
    if(b < -0.005) debtors.push({id,amount:-b});
    if(b > 0.005) creditors.push({id,amount:b});
  });
  const transfers=[];
  let i=0,j=0;
  debtors.sort((a,b)=>b.amount-a.amount);creditors.sort((a,b)=>b.amount-a.amount);
  while(i<debtors.length&&j<creditors.length){
    const amount=Math.min(debtors[i].amount,creditors[j].amount);
    if(amount>0.005)transfers.push({from:debtors[i].id,to:creditors[j].id,amount});
    debtors[i].amount-=amount;creditors[j].amount-=amount;
    if(debtors[i].amount<0.005)i++;
    if(creditors[j].amount<0.005)j++;
  }
  return {balances,transfers};
}
function renderSettlements() {
  const {balances,transfers}=calculateTransfers();
  const box=$("settlementList");
  if(!state.members.length||!state.expenses.length){box.className="settlement-list empty-state";box.textContent="Add members and expenses to calculate settlements.";return;}
  if(!transfers.length){box.className="settlement-list";box.innerHTML='<div class="balanced">✓ Everyone is settled up. No payments needed.</div>';return;}
  box.className="settlement-list";
  box.innerHTML=transfers.map(t=>{
    const from=state.members.find(m=>m.id===t.from)?.name||"Unknown";
    const to=state.members.find(m=>m.id===t.to)?.name||"Unknown";
    return `<div class="settlement-row"><div class="transfer"><strong>${escapeHTML(from)}</strong> pays <strong>${escapeHTML(to)}</strong></div><span class="transfer-amount">${money(t.amount)}</span></div>`;
  }).join("");
}
const categoryIcons={Transport:"🚕",Stay:"🏨",Food:"🍽️",Activities:"🎟️",Shopping:"🛍️",Other:"📌"};
function renderExpenses() {
  const box=$("expenseList");
  if(!state.expenses.length){box.className="expense-list empty-state";box.textContent="Your expenses will appear here.";return;}
  box.className="expense-list";
  box.innerHTML=state.expenses.map(e=>{
    const payer=state.members.find(m=>m.id===e.payerId)?.name||"Removed member";
    const splitNames=e.participantIds.map(id=>state.members.find(m=>m.id===id)?.name).filter(Boolean);
    const date=new Date(e.date).toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
    return `<div class="expense-item"><span class="expense-icon">${categoryIcons[e.category]||"📌"}</span><div class="expense-info"><strong>${escapeHTML(e.title)}</strong><small>Paid by ${escapeHTML(payer)} · Split: ${escapeHTML(splitNames.join(", "))} · ${date}</small></div><span class="expense-amount">${money(e.amount)}</span><button class="delete-expense" title="Delete expense" data-delete-expense="${e.id}">×</button></div>`;
  }).join("");
  document.querySelectorAll("[data-delete-expense]").forEach(btn=>btn.addEventListener("click",()=>{
    if(confirm("Delete this expense?")){state.expenses=state.expenses.filter(e=>e.id!==btn.dataset.deleteExpense);save();}
  }));
}
function exportCSV() {
  if(!state.expenses.length){alert("There are no expenses to export yet.");return;}
  const rows=[["Date","Expense","Category","Amount (INR)","Paid By","Split Between"]];
  state.expenses.forEach(e=>{
    const payer=state.members.find(m=>m.id===e.payerId)?.name||"Unknown";
    const people=e.participantIds.map(id=>state.members.find(m=>m.id===id)?.name||"Unknown").join("; ");
    rows.push([new Date(e.date).toLocaleDateString("en-IN"),e.title,e.category,e.amount.toFixed(2),payer,people]);
  });
  const csv=rows.map(row=>row.map(v=>`"${String(v).replace(/"/g,'""')}"`).join(",")).join("\r\n");
  const blob=new Blob([csv],{type:"text/csv;charset=utf-8;"});
  const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="tripsplit-expenses.csv";a.click();URL.revokeObjectURL(url);
}
render();
