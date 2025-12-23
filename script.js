// --- STATE GLOBAL ---
let projectsIndex = [];
let activeProjectId = null; // Exibido no painel
let expandedSidebarId = null; // Exibido na sidebar
let treeData = [];
let appState = { rootCompleted: false, nodes: {}, sidebarClosed: false };

const defaultTreeData = [{ id: "f1", title: "Fase 1", icon: "architecture", children: [] }];

// --- RESIZE OBSERVER ---
const cardResizeObserver = new ResizeObserver(entries => {
    let needsSave = false;
    for (let entry of entries) {
        const card = entry.target;
        const nodeId = card.id.replace('card-', '');
        if (!appState.nodes[nodeId]) appState.nodes[nodeId] = {};
        
        const newWidth = card.offsetWidth;
        const newHeight = card.offsetHeight;
        
        if (appState.nodes[nodeId].width !== newWidth || appState.nodes[nodeId].height !== newHeight) {
            appState.nodes[nodeId].width = newWidth;
            appState.nodes[nodeId].height = newHeight;
            needsSave = true;
        }
    }
    if (needsSave) {
        saveSilent();
        drawConnections();
    }
});

// --- INIT ---
function init() {
    loadProjectsIndex();
    
    // UI Pref
    const uiState = localStorage.getItem('verdanadesk_ui_pref');
    if (uiState) {
        const parsed = JSON.parse(uiState);
        if (parsed.sidebarClosed) document.body.classList.add('sidebar-closed');
    }

    // Carrega o ultimo projeto ativo, mas SEM expandir a sidebar
    const lastActive = localStorage.getItem('verdanadesk_last_active');
    
    if (lastActive && projectsIndex.find(p => p.id === lastActive)) {
        loadProjectDataOnly(lastActive);
    } else if (projectsIndex.length > 0) {
        loadProjectDataOnly(projectsIndex[0].id);
    } else {
        renderSidebarAccordion(); 
        clearMainView();
    }

    window.addEventListener('resize', drawConnections);
    const observer = new MutationObserver(drawConnections);
    const treeRootEl = document.getElementById('tree-root');
    if(treeRootEl) observer.observe(treeRootEl, { childList: true, subtree: true });
}

// --- PROJECT MANAGEMENT ---
function loadProjectsIndex() {
    const data = localStorage.getItem('verdanadesk_projects_index');
    projectsIndex = data ? JSON.parse(data) : [];
}

function saveProjectsIndex() {
    localStorage.setItem('verdanadesk_projects_index', JSON.stringify(projectsIndex));
}

function createNewProject() {
    const name = prompt("Nome do Projeto:", "Novo Projeto");
    if (!name) return;
    
    const newId = 'proj_' + Date.now();
    const newProject = { id: newId, name: name, progress: 0 };
    projectsIndex.push(newProject);
    
    const initialTree = JSON.parse(JSON.stringify(defaultTreeData));
    const initialState = { rootCompleted: false, nodes: {}, rootNote: '' };
    
    localStorage.setItem(`verdanadesk_tree_${newId}`, JSON.stringify(initialTree));
    localStorage.setItem(`verdanadesk_state_${newId}`, JSON.stringify(initialState));
    
    saveProjectsIndex();
    handleProjectClick(newId);
}

// Clique no Acordeão: Toggles Sidebar + Loads Project
function handleProjectClick(id) {
    if (expandedSidebarId === id) {
        expandedSidebarId = null; // Fecha se já estiver aberto
    } else {
        expandedSidebarId = id; // Abre
    }
    loadProjectDataOnly(id);
}

// Carrega dados para tela principal e atualiza sidebar
function loadProjectDataOnly(id) {
    if (activeProjectId && activeProjectId !== id) saveSilent(); 

    activeProjectId = id;
    localStorage.setItem('verdanadesk_last_active', id);
    
    const savedTree = localStorage.getItem(`verdanadesk_tree_${id}`);
    const savedState = localStorage.getItem(`verdanadesk_state_${id}`);
    
    treeData = savedTree ? JSON.parse(savedTree) : JSON.parse(JSON.stringify(defaultTreeData));
    appState = savedState ? JSON.parse(savedState) : { rootCompleted: false, nodes: {} };

    document.getElementById('fab-btn').style.display = 'flex';
    document.getElementById('card-root').style.display = 'flex';
    document.getElementById('root-title-text').innerText = projectsIndex.find(p => p.id === id)?.name || "Projeto";
    document.getElementById('root-check').checked = appState.rootCompleted;
    document.getElementById('root-note').value = appState.rootNote || '';
    
    renderTree();
    renderSidebarAccordion(); 
}

function collapseAllProjects() {
    expandedSidebarId = null;
    renderSidebarAccordion();
}

function renameProject() {
    if (!activeProjectId) return;
    const currentName = projectsIndex.find(p => p.id === activeProjectId)?.name;
    const newName = prompt("Novo nome:", currentName);
    if (newName && newName !== currentName) {
        const p = projectsIndex.find(p => p.id === activeProjectId);
        if (p) {
            p.name = newName;
            saveProjectsIndex();
            document.getElementById('root-title-text').innerText = newName;
            renderSidebarAccordion();
        }
    }
}

function deleteProjectById(id, event) {
    if(event) event.stopPropagation();

    const projInfo = projectsIndex.find(p => p.id === id);
    if (!projInfo) return;

    if (!confirm(`APAGAR PROJETO?\n\n"${projInfo.name}"`)) return;

    localStorage.removeItem(`verdanadesk_tree_${id}`);
    localStorage.removeItem(`verdanadesk_state_${id}`);

    projectsIndex = projectsIndex.filter(p => p.id !== id);
    saveProjectsIndex();

    if (expandedSidebarId === id) expandedSidebarId = null;

    if (activeProjectId === id) {
        activeProjectId = null;
        localStorage.removeItem('verdanadesk_last_active');
        if (projectsIndex.length > 0) {
            loadProjectDataOnly(projectsIndex[0].id);
        } else {
            clearMainView();
            renderSidebarAccordion();
        }
    } else {
        renderSidebarAccordion();
    }
}

// --- RENDER SIDEBAR ---
function renderSidebarAccordion() {
    const container = document.getElementById('projects-accordion');
    container.innerHTML = '';

    projectsIndex.forEach(proj => {
        const isExpanded = (proj.id === expandedSidebarId);
        const isActiveOnBoard = (proj.id === activeProjectId);
        
        const itemDiv = document.createElement('div');
        itemDiv.className = `accordion-item ${isExpanded ? 'expanded' : ''} ${isActiveOnBoard ? 'active-on-board' : ''}`;

        // Header
        const header = document.createElement('div');
        header.className = 'accordion-header';
        header.onclick = () => handleProjectClick(proj.id);
        
        header.innerHTML = `
            <div class="project-title-row">
                <span>${proj.name}</span>
                <span style="font-size:0.8rem; color:#777;">${proj.progress}%</span>
            </div>
            <div class="project-bar-bg">
                <div class="project-bar" style="width: ${proj.progress}%"></div>
            </div>
        `;
        itemDiv.appendChild(header);

        // Body
        if (isExpanded) {
            const body = document.createElement('div');
            body.className = 'accordion-body';

            const actionRow = document.createElement('div');
            actionRow.className = 'body-actions';
            actionRow.innerHTML = `
                <button class="mini-btn" onclick="downloadProjectById('${proj.id}', event)">
                    <span class="material-icons" style="font-size:14px">save_alt</span> Salvar
                </button>
                <button class="mini-btn del" onclick="deleteProjectById('${proj.id}', event)">
                    <span class="material-icons" style="font-size:14px">delete</span> Excluir
                </button>
            `;
            body.appendChild(actionRow);

            const timelineContainer = document.createElement('div');
            timelineContainer.className = 'timeline-container';
            
            // Se o projeto expandido for o ativo, usa dados atuais. Se não, idealmente carregaria,
            // mas aqui assumimos consistência no fluxo de clique.
            if (isActiveOnBoard) {
                generateTimeline(treeData, timelineContainer);
            } else {
                // Caso clique, ele carrega.
                generateTimeline(treeData, timelineContainer);
            }
            
            body.appendChild(timelineContainer);
            itemDiv.appendChild(body);
        }

        container.appendChild(itemDiv);
    });
}

// --- TIMELINE ---
function generateTimeline(nodes, parentContainer) {
    if (!nodes || nodes.length === 0) {
        parentContainer.innerHTML = '<div style="font-size:0.8rem; color:#999; text-align:center;">Vazio</div>';
        return;
    }
    const wrapper = document.createElement('div');
    wrapper.className = 'timeline-wrapper';
    wrapper.innerHTML = '<div class="timeline-line"></div>';
    
    function buildItems(list, targetEl) {
        list.forEach(node => {
            const st = appState.nodes[node.id]?.status;
            const isCompleted = st === 'completed';
            const itemDiv = document.createElement('div');
            itemDiv.className = `timeline-item ${isCompleted ? 'completed' : ''}`;
            
            const dot = document.createElement('div');
            dot.className = 'timeline-dot';
            itemDiv.appendChild(dot);
            
            const content = document.createElement('div');
            content.className = 'timeline-content';
            const header = document.createElement('div');
            header.className = 'timeline-header';
            const title = document.createElement('span');
            title.className = 'timeline-title';
            title.innerText = node.title;
            
            if(isCompleted) {
                const icon = document.createElement('span');
                icon.className = 'material-icons timeline-icon';
                icon.innerText = 'check';
                header.appendChild(title); header.appendChild(icon);
            } else {
                header.appendChild(title);
            }
            content.appendChild(header);
            itemDiv.appendChild(content);

            itemDiv.onclick = (e) => {
                e.stopPropagation();
                const card = document.getElementById(`card-${node.id}`);
                if(card) {
                    card.scrollIntoView({behavior: "smooth", block: "center", inline: "center"});
                    card.style.transition = 'box-shadow 0.3s';
                    card.style.boxShadow = '0 0 0 4px rgba(41, 128, 185, 0.5)';
                    setTimeout(() => card.style.boxShadow = '', 1000);
                }
            };
            targetEl.appendChild(itemDiv);
            if (node.children && node.children.length > 0) {
                const childrenContainer = document.createElement('div');
                childrenContainer.className = 'timeline-children';
                buildItems(node.children, childrenContainer);
                targetEl.appendChild(childrenContainer);
            }
        });
    }
    buildItems(nodes, wrapper);
    parentContainer.appendChild(wrapper);
}

function clearMainView() {
    document.getElementById('tree-root').innerHTML = '';
    document.getElementById('svg-connections').innerHTML = '';
    document.getElementById('fab-btn').style.display = 'none';
    document.getElementById('card-root').style.display = 'none';
}

// --- TREE RENDER ---
function renderTree() {
    const rootContainer = document.getElementById('tree-root');
    const rootCard = document.getElementById('card-root');
    if (activeProjectId) rootCard.style.display = 'flex'; 

    cardResizeObserver.disconnect();
    rootContainer.innerHTML = '';

    if (!appState.rootCompleted) {
        drawConnections();
        return;
    }
    for (let i = 0; i < treeData.length; i++) {
        const phase = treeData[i];
        let canShow = true;
        if (i > 0) {
            const prevPhase = treeData[i-1];
            if (appState.nodes[prevPhase.id]?.status !== 'completed') canShow = false;
        }
        if (canShow) rootContainer.appendChild(createNodeHTML(phase, true));
        else break;
    }
    document.querySelectorAll('.class-card').forEach(card => cardResizeObserver.observe(card));
    if(rootCard) cardResizeObserver.observe(rootCard);
    setTimeout(drawConnections, 50);
}

function createNodeHTML(node, isPhase = false) {
    const li = document.createElement('li');
    const nodeState = appState.nodes[node.id] || { status: 'pending', note: '' };
    const isCompleted = nodeState.status === 'completed';
    const hasChildren = node.children && node.children.length > 0;
    const icon = isPhase ? 'folder' : (hasChildren ? 'topic' : 'description');
    
    let cardStyle = '';
    if (!isPhase) cardStyle = hasChildren ? '' : 'border-left: 4px solid var(--primary);';
    let sizeStyle = '';
    if (nodeState.width && nodeState.height) {
        sizeStyle = `width: ${nodeState.width}px; height: ${nodeState.height}px;`;
    }
    const domId = `card-${node.id}`;
    const cardHTML = `
        <div id="${domId}" class="class-card ${isCompleted ? 'completed' : ''}" style="${cardStyle} ${sizeStyle}">
            <div class="card-header" style="${!isPhase && !isCompleted ? 'background:#f4f6f7' : ''}">
                <div style="display:flex; align-items:center; gap:5px; flex:1;">
                    <span class="material-icons" style="font-size:16px">${icon}</span>
                    <span contenteditable="true" onblur="updateTitle('${node.id}', this.innerText)" style="outline:none;">${node.title}</span>
                </div>
            </div>
            <div class="card-body">
                <textarea placeholder="Obs..." oninput="saveNodeNote('${node.id}', this.value)">${nodeState.note || ''}</textarea>
                <div class="card-actions">
                    <label class="switch-container">
                        <input type="checkbox" ${isCompleted ? 'checked' : ''} onchange="toggleNodeComplete('${node.id}', this.checked)">
                        <span class="checkmark"></span>
                        <span class="label-text">${isCompleted ? 'OK' : 'Pendente'}</span>
                    </label>
                    <div style="display:flex; gap:2px;">
                        <button class="btn-icon btn-add" onclick="addNode('${node.id}')"><span class="material-icons">add</span></button>
                        <button class="btn-icon btn-delete" onclick="deleteNode('${node.id}')"><span class="material-icons">delete</span></button>
                    </div>
                </div>
            </div>
        </div>`;
    li.innerHTML = cardHTML;
    if (hasChildren) {
        const ul = document.createElement('ul');
        node.children.forEach(child => ul.appendChild(createNodeHTML(child, false)));
        li.appendChild(ul);
    }
    return li;
}

// --- SVG CONNECTIONS ---
function drawConnections() {
    const svg = document.getElementById('svg-connections');
    if(!svg || !activeProjectId) return;
    svg.innerHTML = ''; 
    const treeContainer = document.getElementById('tree-container');
    svg.style.width = treeContainer.scrollWidth + 'px';
    svg.style.height = treeContainer.scrollHeight + 'px';
    if (!appState.rootCompleted) return;
    const rootCard = document.getElementById('card-root');
    const firstPhase = treeData[0] ? document.getElementById(`card-${treeData[0].id}`) : null;
    if (rootCard && firstPhase) drawLine(svg, rootCard, firstPhase, '#bdc3c7');
    for (let i = 0; i < treeData.length; i++) {
        const phase = treeData[i];
        drawHierarchyLines(svg, phase);
        if (i < treeData.length - 1) {
            const nextPhase = treeData[i+1];
            const nextPhaseCard = document.getElementById(`card-${nextPhase.id}`);
            if (nextPhaseCard) connectPhaseToPhase(svg, phase, nextPhaseCard);
        }
    }
}
function drawHierarchyLines(svg, node) {
    if (!node.children || node.children.length === 0) return;
    const parentCard = document.getElementById(`card-${node.id}`);
    if (!parentCard) return;
    node.children.forEach(child => {
        const childCard = document.getElementById(`card-${child.id}`);
        if (childCard) { drawLine(svg, parentCard, childCard, '#bdc3c7'); drawHierarchyLines(svg, child); }
    });
}
function connectPhaseToPhase(svg, currentPhase, nextCard) {
    let connected = false;
    if (currentPhase.children && currentPhase.children.length > 0) {
        currentPhase.children.forEach(child => {
            if (appState.nodes[child.id]?.status === 'completed') {
                const childCard = document.getElementById(`card-${child.id}`);
                if (childCard) { drawLine(svg, childCard, nextCard, '#27ae60'); connected = true; }
            }
        });
    }
    if (!connected) {
        const phaseCard = document.getElementById(`card-${currentPhase.id}`);
        if (phaseCard) drawLine(svg, phaseCard, nextCard, '#bdc3c7');
    }
}
function drawLine(svg, elemA, elemB, color) {
    const rectA = elemA.getBoundingClientRect();
    const rectB = elemB.getBoundingClientRect();
    const container = document.getElementById('tree-container').getBoundingClientRect();
    const x1 = rectA.left + rectA.width / 2 - container.left;
    const y1 = rectA.bottom - container.top; 
    const x2 = rectB.left + rectB.width / 2 - container.left;
    const y2 = rectB.top - container.top; 
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    const d = `M ${x1} ${y1} C ${x1} ${y1 + 40}, ${x2} ${y2 - 40}, ${x2} ${y2}`;
    path.setAttribute('d', d); path.setAttribute('stroke', color); path.setAttribute('stroke-width', '2'); path.setAttribute('fill', 'none');
    svg.appendChild(path);
}

// --- CRUD & UTILS ---
function addNode(parentId) {
    const title = prompt("Nome:", "Novo Item");
    if (!title) return;
    const newId = 'n' + Date.now();
    const newNode = { id: newId, title: title, children: [] };
    if (parentId === 'root') treeData.push(newNode);
    else {
        const parent = findNode(treeData, parentId);
        if (parent) {
            if(!parent.children) parent.children = [];
            parent.children.push(newNode);
        }
    }
    saveAndRender();
}
function deleteNode(id) {
    if(!confirm("Excluir item e filhos?")) return;
    const rootIndex = treeData.findIndex(n => n.id === id);
    if (rootIndex > -1) treeData.splice(rootIndex, 1);
    else {
        const parent = findParent(treeData, id);
        if (parent) parent.children = parent.children.filter(n => n.id !== id);
    }
    delete appState.nodes[id];
    saveAndRender();
}
function updateTitle(id, val) { const n = findNode(treeData, id); if(n) { n.title = val; saveAndRender(); } }
function findNode(nodes, id) { for(let n of nodes){ if(n.id===id)return n; if(n.children){const f=findNode(n.children,id);if(f)return f;}} return null; }
function findParent(nodes, id) { for(let n of nodes){ if(n.children && n.children.some(c=>c.id===id)) return n; if(n.children){const f=findParent(n.children,id);if(f)return f;}} return null; }

function saveAndRender() { 
    saveToStorage(); 
    renderTree(); 
    renderSidebarAccordion(); 
    updateProgress(); 
}

function saveSilent() { saveToStorage(); }
function saveToStorage() { 
    if (!activeProjectId) return;
    localStorage.setItem(`verdanadesk_tree_${activeProjectId}`, JSON.stringify(treeData));
    localStorage.setItem(`verdanadesk_state_${activeProjectId}`, JSON.stringify(appState));
    updateProgress(true); 
}

function toggleRootComplete(val) { appState.rootCompleted = val; saveAndRender(); }
function saveRootNote(val) { appState.rootNote = val; saveSilent(); }
function toggleNodeComplete(id, val) { 
    if(!appState.nodes[id]) appState.nodes[id] = {}; 
    appState.nodes[id].status = val ? 'completed' : 'pending'; 
    saveAndRender(); 
}
function saveNodeNote(id, val) { 
    if(!appState.nodes[id]) appState.nodes[id] = {}; 
    appState.nodes[id].note = val; 
    saveSilent(); 
}

function toggleSidebar() { 
    document.body.classList.toggle('sidebar-closed'); 
    localStorage.setItem('verdanadesk_ui_pref', JSON.stringify({sidebarClosed: document.body.classList.contains('sidebar-closed')}));
    // Vários timeouts para garantir que o SVG redesenhe durante a animação de slide
    setTimeout(drawConnections, 100);
    setTimeout(drawConnections, 200);
    setTimeout(drawConnections, 350);
}

// --- DOWNLOADS ---
function downloadProjectById(id, event) {
    if(event) event.stopPropagation();
    const projInfo = projectsIndex.find(p => p.id === id);
    if (!projInfo) return;
    const savedTree = localStorage.getItem(`verdanadesk_tree_${id}`);
    const savedState = localStorage.getItem(`verdanadesk_state_${id}`);
    const exportData = { info: projInfo, tree: savedTree ? JSON.parse(savedTree) : [], state: savedState ? JSON.parse(savedState) : {} };
    downloadJSON(exportData, `PROJETO - ${projInfo.name}.json`);
}
function downloadAllData() {
    if (projectsIndex.length === 0) { alert("Vazio!"); return; }
    const fullBackup = { type: 'VERDANADESK_FULL_BACKUP', date: new Date().toISOString(), index: projectsIndex, projects: {} };
    projectsIndex.forEach(proj => {
        const t = localStorage.getItem(`verdanadesk_tree_${proj.id}`);
        const s = localStorage.getItem(`verdanadesk_state_${proj.id}`);
        fullBackup.projects[proj.id] = { tree: t ? JSON.parse(t) : [], state: s ? JSON.parse(s) : {} };
    });
    downloadJSON(fullBackup, `BACKUP_GERAL_${Date.now()}.json`);
}
function downloadJSON(data, filename) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type: 'application/json'}));
    a.download = filename;
    a.click();
}

function updateProgress(saveToGlobal = false) { 
    let t=0, c=0; 
    function w(ns){ ns.forEach(n=>{ t++; if(appState.nodes[n.id]?.status==='completed')c++; if(n.children)w(n.children); }); } 
    w(treeData); 
    const p = t===0 ? 0 : Math.round((c/t)*100); 
    if (saveToGlobal && activeProjectId) {
        const proj = projectsIndex.find(p => p.id === activeProjectId);
        if (proj && proj.progress !== p) {
            proj.progress = p;
            saveProjectsIndex();
        }
    }
}

init();