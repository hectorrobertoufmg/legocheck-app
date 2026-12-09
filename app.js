"use strict";

const $ = id => document.getElementById(id);
const KEY = "legocheck-data-v1";

const COLORS = {
    "Estrutural":"#8055a6",
    "Conexão":"#a84375",
    "Movimentação":"#567c22",
    "Decoração":"#216b91",
    "Eletrônica":"#8b6900",
    "Acessórios":"#596579"
};

const categories = Object.keys(COLORS);
const partMap = new Map(CATALOG.map(p=>[p.id,p]));

let boxes = [];
let storageError = false;

try {
    const stored = JSON.parse(localStorage.getItem(KEY) || "[]");
    boxes = validateBackup(stored);
} catch(error) {
    storageError = true;
    alert("Falha ao ler inventário. Os dados originais não serão sobrescritos.");
}

let active = boxes[0]?.id || "";
let category = "";

function current() {
    return boxes.find(b=>b.id===active);
}

function record(box,part) {
    return box.records[part.id] ||
        {checked:false,missing:0};
}

function save() {
    if(storageError) {
        alert("Restaure um backup válido antes de continuar.");
        return false;
    }

    try {
        localStorage.setItem(KEY,JSON.stringify(boxes));
        return true;
    } catch(error) {
        alert("Falha ao salvar. Exporte um backup.");
        return false;
    }
}

function addBox() {
    if(storageError) return;

    const name = $("boxName").value.trim();
    if(!name) return;

    if(boxes.some(b=>b.name.toLowerCase()===name.toLowerCase())) {
        alert("Esta caixa já existe.");
        return;
    }

    const box = {
        id:crypto.randomUUID(),
        name,
        records:{}
    };

    boxes.push(box);
    active = box.id;
    $("boxName").value = "";
    save();
    render();
}

function renameBox() {
    const box = current();
    if(!box || storageError) return;

    const value = prompt("Novo nome da caixa:",box.name);
    if(value===null) return;

    const name = value.trim();
    if(!name || name.length>60) return;

    if(boxes.some(b=>b.id!==box.id &&
        b.name.toLowerCase()===name.toLowerCase())) {
        alert("Este nome já existe.");
        return;
    }

    box.name = name;
    save();
    render();
}

function deleteBox() {
    const box = current();
    if(!box || storageError) return;

    if(!confirm("Excluir "+box.name+" e todas as suas conferências?")) return;

    boxes = boxes.filter(b=>b.id!==box.id);
    active = boxes[0]?.id || "";
    save();
    render();
}

function setRecord(part,delta,complete=false) {
    const box = current();
    if(!box || storageError) return;

    const old = record(box,part);

    box.records[part.id] = {
        checked:true,
        missing:complete ? 0 :
            Math.max(0,Math.min(part.qty,old.missing+delta))
    };

    save();
    render();
}

function resetPart(part) {
    const box = current();
    if(!box || storageError) return;

    delete box.records[part.id];
    save();
    render();
}

function completeCategory() {
    const box = current();
    if(!box || !category || storageError) return;

    const pending = CATALOG.filter(
        p=>p.category===category && !record(box,p).checked
    );

    if(!pending.length) return;

    if(!confirm(
        "Você conferiu fisicamente as "+pending.length+
        " peças distintas ainda pendentes e confirma que nenhuma unidade está faltando?"
    )) return;

    pending.forEach(p=>{
        box.records[p.id] = {checked:true,missing:0};
    });

    save();
    render();
}

function el(tag,text="",className="") {
    const node = document.createElement(tag);
    node.textContent = text;
    if(className) node.className = className;
    return node;
}

function btn(text,action,className="") {
    const button = el("button",text,className);
    button.onclick = action;
    return button;
}

function normalize(text) {
    return text.toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g,"");
}

function getStats(box) {
    let checked=0,missing=0,present=0,pendingUnits=0;

    for(const p of CATALOG) {
        const r = record(box,p);

        if(r.checked) {
            checked++;
            missing += r.missing;
            present += p.qty-r.missing;
        } else {
            pendingUnits += p.qty;
        }
    }

    return {
        checked,missing,present,pendingUnits,
        pending:CATALOG.length-checked
    };
}

function renderCategories(box) {
    const target = $("categories");
    target.replaceChildren();

    for(const name of categories) {
        const parts = CATALOG.filter(p=>p.category===name);
        const checked = box ?
            parts.filter(p=>record(box,p).checked).length : 0;

        const button = btn(name,()=>{
            category = category===name ? "" : name;
            render();
        },"category"+(category===name?" active":""));

        button.style.backgroundColor = COLORS[name];

        button.append(el("small",checked+"/"+parts.length+" conferidos"));
        target.append(button);
    }
}

function render() {
    const select = $("boxSelect");
    select.replaceChildren();

    if(!boxes.length) {
        select.add(new Option("Nenhuma caixa cadastrada",""));
    }

    boxes.forEach(b=>select.add(new Option(b.name,b.id)));
    select.value = active;

    const box = current();
    const stats = box ? getStats(box) :
        {checked:0,missing:0,pending:104};

    $("checked").textContent = stats.checked+"/104";
    $("missing").textContent = stats.missing;
    $("progress").value = stats.checked;
    $("progressText").textContent =
        Math.round(stats.checked/104*100)+"%";

    ["renameBox","deleteBox","pdfBox"].forEach(
        id=>$(id).disabled = !box
    );

    $("pdfAll").disabled = !boxes.length;
    $("completeCategory").disabled =
        !box || !category || !CATALOG.some(
            p=>p.category===category && !record(box,p).checked
        );

    renderCategories(box);

    const list = $("parts");
    list.replaceChildren();

    if(!box) {
        $("results").textContent = "";
        list.textContent = "Cadastre uma caixa para começar.";
        return;
    }

    const query = normalize($("search").value);
    const filter = $("statusFilter").value;

    const parts = CATALOG.filter(p=>{
        const r = record(box,p);

        if(category && p.category!==category) return false;
        if(!normalize(p.name+" "+p.id).includes(query)) return false;

        if(filter==="pending") return !r.checked;
        if(filter==="missing") return r.checked && r.missing>0;
        if(filter==="complete") return r.checked && r.missing===0;

        return true;
    });

    $("results").textContent = parts.length+" tipos de peças";

    for(const p of parts) {
        const r = record(box,p);
        const card = el("article","","part");

        const top = el("div","","part-top");

        const image = document.createElement("img");
        image.src = p.image;
        image.alt = p.name;
        image.loading = "lazy";
        image.onclick = ()=>{
            $("largeImage").src = p.image;
            $("largeImage").alt = p.name;
            $("imageViewer").hidden = false;
        };

        const description = el("div");
        description.append(
            el("h3",p.name),
            el("small","Código: "+p.id),
            el("div","Quantidade original: "+p.qty)
        );

        top.append(image,description);

        const controls = el("div","","controls");
        const minus = btn("-",()=>setRecord(p,-1),"secondary");
        const plus = btn("+",()=>setRecord(p,1));

        minus.disabled = r.missing===0;
        plus.disabled = r.missing>=p.qty;

        controls.append(
            minus,
            el("span",String(r.missing),"counter"),
            plus,
            btn("Completa",()=>setRecord(p,0,true),"complete")
        );

        const status = !r.checked ?
            "Ainda não conferida" :
            r.missing>0 ?
            "Faltam "+r.missing+" de "+p.qty+" unidades" :
            "Quantidade correta";

        const statusClass = !r.checked ?
            "muted" : r.missing>0 ? "red" : "green";

        card.append(
            top,
            el("div","Quantidade faltante","muted"),
            controls,
            el("p",status,"part-status "+statusClass)
        );

        if(r.checked) {
            const undo = btn("Voltar a pendente",
                ()=>resetPart(p),"secondary");
            undo.style.marginTop="8px";
            card.append(undo);
        }

        list.append(card);
    }
}

function generatePDF(selected) {
    if(!selected.length) return;

    if(!window.jspdf) {
        alert("Biblioteca de PDF indisponível.");
        return;
    }

    const {jsPDF} = window.jspdf;
    const doc = new jsPDF();
    let y = 0;

    function pageHeader() {
        doc.setFillColor(23,37,84);
        doc.rect(0,0,210,24,"F");

        doc.setTextColor(255);
        doc.setFont("helvetica","bold");
        doc.setFontSize(19);
        doc.text("LegoCheck",14,11);

        doc.setFontSize(9);
        doc.text("LEGO WeDo 2.0 - Inventário",14,18);

        doc.setTextColor(30,41,59);
        y=35;
    }

    function ensure(height) {
        if(y+height>280) {
            doc.addPage();
            pageHeader();
        }
    }

    function line(text,bold=false,size=10) {
        doc.setFont("helvetica",bold?"bold":"normal");
        doc.setFontSize(size);

        const lines = doc.splitTextToSize(text,180);
        ensure(lines.length*5+2);

        doc.setFont("helvetica",bold?"bold":"normal");
        doc.setFontSize(size);
        doc.text(lines,14,y);
        y += lines.length*5+2;
    }

    pageHeader();
    line("Relatório de conferência",true,15);
    line(new Date().toLocaleString("pt-BR"));
    line("Catálogo de referência: 104 tipos / 280 unidades");
    y+=4;

    for(let i=0;i<selected.length;i++) {
        const box = selected[i];

        if(i>0) {
            doc.addPage();
            pageHeader();
        }

        const stats = getStats(box);

        line(box.name,true,15);
        line("Esperadas: 280 unidades");
        line("Presentes confirmadas: "+stats.present);
        line("Faltantes confirmadas: "+stats.missing);
        line("Unidades ainda não conferidas: "+stats.pendingUnits);
        line("Tipos conferidos: "+stats.checked+"/104");

        if(stats.pending>0) {
            line("ATENÇÃO: conferência ainda incompleta.",true);
        }

        const groups = [
            ["PEÇAS FALTANTES",
                p=>record(box,p).checked && record(box,p).missing>0],
            ["PEÇAS COMPLETAS",
                p=>record(box,p).checked && record(box,p).missing===0],
            ["PEÇAS NÃO CONFERIDAS",
                p=>!record(box,p).checked]
        ];

        for(const [title,filter] of groups) {
            y+=4;
            ensure(23);

            doc.setFillColor(226,232,240);
            doc.rect(12,y-5,186,9,"F");
            line(title,true,11);

            const parts = CATALOG.filter(filter);

            if(!parts.length) {
                line("Nenhuma.");
            }

            for(const p of parts) {
                const r = record(box,p);
                ensure(22);

                line(p.name,true);
                line("Código: "+p.id+
                    " | Original: "+p.qty, false,9);

                line(r.checked ?
                    "Presentes: "+(p.qty-r.missing)+
                    " | Faltantes: "+r.missing :
                    "Situação: não conferida",false,9);

                y+=1;
            }
        }
    }

    const pages = doc.getNumberOfPages();

    for(let i=1;i<=pages;i++) {
        doc.setPage(i);
        doc.setFontSize(9);
        doc.setTextColor(100,116,139);
        doc.text("LegoCheck - "+i+"/"+pages,105,290,{align:"center"});
    }

    const date = new Date().toISOString().slice(0,10);
    doc.save("LegoCheck-"+date+".pdf");
}

function validateBackup(data) {
    if(!Array.isArray(data)) throw Error("Backup inválido");

    const ids = new Set();
    const names = new Set();

    return data.map(box=>{
        if(!box || typeof box.id!=="string" ||
            typeof box.name!=="string" ||
            !box.id.trim() || !box.name.trim() ||
            box.name.length>60 || ids.has(box.id) ||
            names.has(box.name.trim().toLowerCase()) ||
            !box.records || typeof box.records!=="object" ||
            Array.isArray(box.records)) {
            throw Error("Caixa inválida");
        }

        ids.add(box.id);
        names.add(box.name.trim().toLowerCase());

        const entries = [];

        for(const [id,r] of Object.entries(box.records)) {
            const p = partMap.get(id);

            if(!p || !r ||
                typeof r.checked!=="boolean" ||
                !Number.isInteger(r.missing) ||
                r.missing<0 || r.missing>p.qty ||
                (!r.checked && r.missing!==0)) {
                throw Error("Registro inválido: "+id);
            }

            entries.push([id,{
                checked:r.checked,
                missing:r.missing
            }]);
        }

        return {
            id:box.id,
            name:box.name.trim(),
            records:Object.fromEntries(entries)
        };
    });
}

function backup() {
    const data = storageError ?
        localStorage.getItem(KEY) :
        JSON.stringify(boxes,null,2);

    const blob = new Blob([data||"[]"],{
        type:"application/json"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href=url;
    link.download="LegoCheck-backup-"+Date.now()+".json";
    link.click();

    setTimeout(()=>URL.revokeObjectURL(url),2000);
}

async function restore(file) {
    if(!file) return;

    try {
        if(file.size>20*1024*1024) {
            throw Error("Arquivo muito grande");
        }

        const restored = validateBackup(
            JSON.parse(await file.text())
        );

        if(!confirm(
            "Restaurar "+restored.length+
            " caixa(s)? Os registros atuais serão substituídos."
        )) return;

        const previous = localStorage.getItem(KEY);

        if(previous!==null) {
            localStorage.setItem(
                KEY+"-before-restore",previous
            );
        }

        localStorage.setItem(KEY,JSON.stringify(restored));

        storageError=false;
        boxes=restored;
        active=boxes[0]?.id||"";
        render();

        alert("Backup restaurado.");
    } catch(error) {
        alert("Falha: "+error.message);
    } finally {
        $("backupFile").value="";
    }
}

async function checkOffline() {
    const indicator = $("offlineStatus");

    try {
        if(!navigator.serviceWorker?.controller) {
            throw Error("Aplicativo ainda não controlado");
        }

        const cache = await caches.open("legocheck-v3-e09191f2aadd4ee3baf5dca325cb93dd");

        const required = [
            "./index.html","./style.css","./app.js",
            "./catalog.js","./jspdf.min.js",
            "./manifest.json","./icon-192.png","./icon-512.png",
            ...CATALOG.map(p=>"./"+p.image)
        ];

        const cached = await Promise.all(
            required.map(path=>cache.match(path))
        );

        if(!cached.every(Boolean)) {
            throw Error("Cache incompleto");
        }

        indicator.className="notice ready";
        indicator.textContent =
            "Pronto para uso offline. Todas as imagens disponíveis.";

    } catch {
        indicator.className="notice";
        indicator.textContent =
            "Modo offline ainda não confirmado. Atualize a página.";
    }
}

$("addBox").onclick=addBox;
$("renameBox").onclick=renameBox;
$("deleteBox").onclick=deleteBox;

$("boxSelect").onchange=e=>{
    active=e.target.value;
    render();
};

$("search").oninput=render;
$("statusFilter").onchange=render;
$("completeCategory").onclick=completeCategory;

$("pdfBox").onclick=()=>generatePDF([current()].filter(Boolean));
$("pdfAll").onclick=()=>generatePDF(boxes);

$("backup").onclick=backup;
$("restore").onclick=()=>$("backupFile").click();
$("backupFile").onchange=e=>restore(e.target.files[0]);

$("persist").onclick=async()=>{
    try {
        const granted = await navigator.storage?.persist?.();
        alert(granted ?
            "Armazenamento persistente autorizado." :
            "Permissão não concedida. Mantenha backups.");
    } catch {
        alert("Recurso indisponível.");
    }
};

$("closeImage").onclick=()=>$("imageViewer").hidden=true;

if("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js",{
        updateViaCache:"none"
    }).then(reg=>{
        reg.update().catch(()=>{});
        checkOffline();
    }).catch(()=>{});

    navigator.serviceWorker.ready.then(checkOffline);
    navigator.serviceWorker.addEventListener(
        "controllerchange",checkOffline
    );
}

window.addEventListener("online",checkOffline);
window.addEventListener("offline",checkOffline);

render();
checkOffline();