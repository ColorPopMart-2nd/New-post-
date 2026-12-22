const DEPARTMENTS = [
  ["Sales","↗","Product discovery, sales planning, and conversion improvement."],
  ["Deals","◇","Offer planning, partnerships, and deal tracking."],
  ["Marketing","✳","Campaign planning, content, and audience growth."],
  ["Customer Service","♡","Support workflows, response drafts, and issue tracking."],
  ["Operations","⌘","Store operations, fulfillment planning, and process control."],
  ["Back Office","▤","Administration, finance organization, and record keeping."],
  ["Intelligence","◎","Research, reporting, and business insights."]
];
const STORAGE_KEY = "neural-core-colorpopmart-v1"; // Local-only storage; not a cloud database.
let storageAvailable = true;
let state = loadState();
function loadState(){
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if(saved && Array.isArray(saved.tasks) && Array.isArray(saved.approvals)) return saved;
  } catch(e) {}
  return {tasks:[], approvals:[]};
}
function saveState(){
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    storageAvailable = true;
  } catch(e) {
    storageAvailable = false;
    const notice = document.getElementById("storage-warning");
    if (notice) notice.hidden = false;
  }
}
function escapeHTML(value){
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function makeId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2,7); }
const pageNames = {
  overview:"Command Center", departments:"Departments", tasks:"Task Queue",
  approvals:"Approval Queue", ledger:"Revenue Ledger", settings:"System Settings"
};
function navigate(page){
  if(!pageNames[page] || !document.getElementById("page-"+page)) return;
  document.querySelectorAll(".page").forEach(el=>el.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(el=>el.classList.toggle("active",el.dataset.page===page));
  document.getElementById("page-"+page).classList.add("active");
  document.getElementById("page-title").textContent=pageNames[page];
  document.querySelector(".sidebar").classList.remove("open");
  render();
  window.scrollTo({top:0,behavior:"smooth"});
}
document.getElementById("navigation").addEventListener("click",e=>{
  const button=e.target.closest("[data-page]");
  if(button) navigate(button.dataset.page);
});
document.addEventListener("click",e=>{
  const go=e.target.closest("[data-go]");
  if(go) navigate(go.dataset.go);
});
function renderDepartments(){
  const html=DEPARTMENTS.map(([name,icon,desc])=>`
    <article class="department-card">
      <div class="dept-icon">${icon}</div><h3>${name}</h3>
      <p>${desc}</p><div class="dept-status">● PLANNING WORKSPACE</div>
    </article>`).join("");
  document.getElementById("overview-departments").innerHTML=html;
  document.getElementById("all-departments").innerHTML=html;
  document.getElementById("task-department").innerHTML=DEPARTMENTS.map(d=>`<option>${d[0]}</option>`).join("");
}
function renderTasks(){
  const filter=document.getElementById("task-filter").value;
  const tasks=state.tasks.filter(t=>filter==="All"||t.status===filter).slice().reverse();
  document.getElementById("task-list").innerHTML=tasks.length ? tasks.map(t=>`
    <article class="task-item">
      <div class="task-main">
        <strong>${escapeHTML(t.title)}</strong>
        <div class="task-meta">${escapeHTML(t.department)} · ${escapeHTML(t.priority)} priority · ${new Date(t.createdAt).toLocaleString()}</div>
        ${t.notes?`<div class="task-meta">${escapeHTML(t.notes)}</div>`:""}
        <div class="task-meta">Status: ${escapeHTML(t.status)}</div>
      </div>
      <div class="task-actions">
        ${t.status!=="Completed"?`<button class="small-btn" data-task-action="progress" data-id="${t.id}">${t.status==="Open"?"Start":"Reopen"}</button><button class="small-btn" data-task-action="approval" data-id="${t.id}">Request approval</button><button class="small-btn" data-task-action="complete" data-id="${t.id}">Complete</button>`:""}
        <button class="small-btn" data-task-action="delete" data-id="${t.id}">Delete</button>
      </div>
    </article>`).join("") : `<div class="empty-state">No tasks in this view. Add a task above to begin.</div>`;
  const open=state.tasks.filter(t=>t.status==="Open"||t.status==="In progress").length;
  const waiting=state.approvals.filter(a=>a.status==="Pending").length;
  document.getElementById("stat-open").textContent=open;
  document.getElementById("stat-approval").textContent=waiting;
  document.getElementById("stat-complete").textContent=state.tasks.filter(t=>t.status==="Completed").length;
  document.getElementById("task-count").textContent=open;
  document.getElementById("approval-count").textContent=waiting;
  const recent=state.tasks.slice(-4).reverse();
  document.getElementById("recent-tasks").innerHTML=recent.length?recent.map(t=>`<div class="recent-item"><strong>${escapeHTML(t.title)}</strong><div class="task-meta">${escapeHTML(t.department)} · ${escapeHTML(t.status)}</div></div>`).join(""):`<div class="empty-state">No tasks yet. Create your first task to get started.</div>`;
}
function renderApprovals(){
  const items=state.approvals.slice().reverse();
  document.getElementById("approval-list").innerHTML=items.length?items.map(a=>`
    <article class="approval-item">
      <div class="task-main"><strong>${escapeHTML(a.title)}</strong><div class="task-meta">${escapeHTML(a.department)} · Requested ${new Date(a.createdAt).toLocaleString()}</div><div class="task-meta">${escapeHTML(a.status)}${a.decisionAt?" · "+new Date(a.decisionAt).toLocaleString():""}</div></div>
      <div class="task-actions">${a.status==="Pending"?`<button class="small-btn" data-approval-action="approve" data-id="${a.id}">Record approval</button><button class="small-btn" data-approval-action="reject" data-id="${a.id}">Reject</button>`:"<span class='status-pill'>"+escapeHTML(a.status)+"</span>"}</div>
    </article>`).join(""):`<div class="empty-state">No approval requests. When a task needs owner review, it will appear here.</div>`;
}
function render(){
  renderTasks();
  renderApprovals();
}
document.getElementById("task-form").addEventListener("submit",e=>{
  e.preventDefault();
  const title=document.getElementById("task-title").value.trim();
  if(!title) return;
  const department=document.getElementById("task-department").value;
  const duplicate=state.tasks.some(t=>t.title.trim().toLowerCase()===title.toLowerCase() && t.department===department && t.status!=="Completed");
  if(duplicate){ alert("An active task with this title already exists in that department."); return; }
  state.tasks.push({
    id:makeId(), title,
    department,
    priority:document.getElementById("task-priority").value,
    notes:document.getElementById("task-notes").value.trim(),
    status:"Open", createdAt:new Date().toISOString()
  });
  saveState();
  e.target.reset();
  render();
  document.getElementById("task-title").focus();
});
document.getElementById("task-filter").addEventListener("change",renderTasks);
document.getElementById("task-list").addEventListener("click",e=>{
  const btn=e.target.closest("[data-task-action]");
  if(!btn) return;
  const task=state.tasks.find(t=>t.id===btn.dataset.id);
  if(!task) return;
  if(btn.dataset.taskAction==="progress") task.status=task.status==="Open"?"In progress":"Open";
  if(btn.dataset.taskAction==="complete") task.status="Completed";
  if(btn.dataset.taskAction==="delete"){
    if(!confirm("Delete this task from this device?")) return;
    state.tasks=state.tasks.filter(t=>t.id!==task.id);
  }
  if(btn.dataset.taskAction==="approval"){
    const existing=state.approvals.some(a=>a.taskId===task.id&&a.status==="Pending");
    if(existing){alert("This task already has a pending approval request.");return;}
    state.approvals.push({id:makeId(),taskId:task.id,title:task.title,department:task.department,status:"Pending",createdAt:new Date().toISOString()});
    task.status="Needs approval";
  }
  saveState();render();
});
document.getElementById("approval-list").addEventListener("click",e=>{
  const btn=e.target.closest("[data-approval-action]");
  if(!btn) return;
  const approval=state.approvals.find(a=>a.id===btn.dataset.id);
  if(!approval||approval.status!=="Pending") return;
  approval.status=btn.dataset.approvalAction==="approve"?"Approved locally":"Rejected";
  approval.decisionAt=new Date().toISOString();
  // This records an owner decision only; it does not execute an external action.
  const task=state.tasks.find(t=>t.id===approval.taskId);
  if(task) task.status=approval.status==="Approved locally"?"Open":"Open";
  saveState();render();
});
document.getElementById("export-data").addEventListener("click",()=>{
  const blob=new Blob([JSON.stringify({schemaVersion:1,app:"Neural Core — ColorPopMart Command Center",exportedAt:new Date().toISOString(),storage:"local-device-only",...state},null,2)],{type:"application/json"});
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a");a.href=url;a.download="neural-core-backup.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
});
document.getElementById("clear-data").addEventListener("click",()=>{
  if(!confirm("This permanently clears locally saved tasks and approval records from this browser. Continue?")) return;
  state={tasks:[],approvals:[]};saveState();render();
});
document.getElementById("menu-toggle").addEventListener("click",()=>document.querySelector(".sidebar").classList.toggle("open"));
renderDepartments();
render();
if(!storageAvailable){
  const notice=document.getElementById("storage-warning");
  if(notice) notice.hidden=false;
}
if("serviceWorker" in navigator && location.protocol.startsWith("http")){
  window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
}
