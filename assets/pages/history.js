/* ============== 历史评测管理 ============== */
window.PageHistory = (function () {
  let state = {
    types: ['全选'],       // R1: 多选（含全选项）
    results: ['全选'],
    servers: ['全选'],     // R1: 新增服务器
    pets: ['全选'],        // R1: 新增桌宠
    agentVersions: ['全选'],
    keyword: '',
    dateFrom: '', dateTo: '',
    page: 1, pageSize: 20,
    batchMode: false,
    selected: new Set(),
  };

  function getProjectCfg() {
    return MockDB.projectMap[MockDB.state.project] || { servers: MockDB.servers, pets: MockDB.pets, agents: MockDB.agentVersions };
  }

  function matchMulti(val, arr) {
    return arr.includes('全选') || arr.includes(val);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  function intentName(key) {
    const it = (MockDB.intentCategories || []).find(x => x.key === key);
    return it ? it.name : (key || '-');
  }

  function render($main) {
    const pcfg = getProjectCfg();
    const typeOpts = ['全选', '人工评测', '自动评测'];
    const resultOpts = ['全选', 'pass', 'fail', 'unrated'];
    const resultLabels = { '全选':'全选', pass:'通过', fail:'不通过', unrated:'未评分' };

    const records = MockDB.historyRecords.filter(r => {
      if (r.project !== MockDB.state.project) return false;
      if (!matchMulti(r.type, state.types)) return false;
      if (!matchMulti(r.result, state.results)) return false;
      if (!matchMulti(r.server, state.servers)) return false;
      if (!matchMulti(r.pet, state.pets)) return false;
      if (!matchMulti(r.agentVersion, state.agentVersions)) return false;
      if (state.keyword) {
        const k = state.keyword.toLowerCase();
        if (!r.id.toLowerCase().includes(k) && !r.input.toLowerCase().includes(k) && !r.output.toLowerCase().includes(k)) return false;
      }
      if (state.dateFrom && r.timeStamp < new Date(state.dateFrom).getTime()) return false;
      if (state.dateTo && r.timeStamp > new Date(state.dateTo).getTime() + 86400000) return false;
      return true;
    });
    const start = (state.page - 1) * state.pageSize;
    const pageList = records.slice(start, start + state.pageSize);

    // R1: 多选下拉 HTML 生成器
    function msSelect(id, label, opts, selected, labelMap) {
      const displayText = selected.includes('全选') ? '全选' : selected.join(', ');
      return `
        <div>
          <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">${label}</label>
          <div class="ms-dropdown ms-filter" id="${id}_wrap" style="width:100%;">
            <div class="ms-dropdown-trigger ms-filter-trigger" data-id="${id}">
              <span class="ms-trigger-text" title="${esc(displayText)}">${esc(displayText)}</span>
              <span class="caret">▾</span>
            </div>
            <div class="ms-dropdown-menu ms-filter-menu" id="${id}_menu" style="display:none;">
              ${opts.map(o => {
                const lbl = labelMap ? (labelMap[o] || o) : o;
                const checked = selected.includes(o);
                return `<label class="ms-item"><input type="checkbox" data-val="${esc(o)}" ${checked?'checked':''}/><span class="ms-item-name">${esc(lbl)}</span></label>`;
              }).join('')}
            </div>
          </div>
        </div>
      `;
    }

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">评测历史</h2>
        <span class="page-subtitle">当前项目：${MockDB.state.project}</span>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <div class="card-body">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:12px;align-items:end;">
            ${msSelect('fType', '评测类型', typeOpts, state.types)}
            ${msSelect('fResult', '结果', resultOpts, state.results, resultLabels)}
            ${msSelect('fServer', '服务器', ['全选', ...pcfg.servers], state.servers)}
            ${msSelect('fPet', '桌宠', ['全选', ...pcfg.pets], state.pets)}
            ${msSelect('fVer', 'Agent版本', ['全选', ...pcfg.agents], state.agentVersions)}
            <div>
              <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">关键词</label>
              <input class="input" id="fKW" style="width:100%;" placeholder="搜索 ID / 输入 / 输出" value="${esc(state.keyword)}"/>
            </div>
            <div style="grid-column: span 2;">
              <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">时间范围</label>
              <div style="display:flex;align-items:center;gap:6px;">
                <input class="input" type="date" id="fFrom" value="${state.dateFrom}" style="flex:1;min-width:0;"/>
                <span style="color:var(--text-4);font-size:12px;">至</span>
                <input class="input" type="date" id="fTo" value="${state.dateTo}" style="flex:1;min-width:0;"/>
              </div>
            </div>
            <div style="display:flex;gap:8px;">
              <button class="btn btn-primary" id="btnFilter">筛选</button>
              <button class="btn" id="btnReset">重置</button>
            </div>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="toolbar" style="border-bottom:1px solid var(--border);">
          <div class="toolbar-left">
            ${state.batchMode
              ? `<span style="font-size:12px;color:var(--text-3);">已选 ${state.selected.size} 条</span>`
              : `<span style="font-size:12px;color:var(--text-3);">共 ${records.length} 条记录</span>`}
          </div>
          <div class="toolbar-right">
            ${state.batchMode
              ? `<button class="btn" id="btnBatchCancel">取消批量</button><button class="btn btn-primary" id="btnBatchAdd">加入评测集</button>`
              : `<button class="btn" id="btnBatch">批量选择</button>`}
          </div>
        </div>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                ${state.batchMode ? '<th style="width:32px"><input type="checkbox" id="checkAll"/></th>' : ''}
                <th style="width:80px">ID</th>
                <th style="max-width:200px">输入问题</th>
                <th style="max-width:200px">Agent输出</th>
                <th style="width:80px">结果</th>
                <th style="width:80px">类型</th>
                <th style="width:80px">Agent版本</th>
                <th style="width:80px">服务器</th>
                <th style="width:80px">桌宠</th>
                <th style="width:130px">时间</th>
                <th style="width:80px">评测人</th>
                <th style="width:120px" class="col-action">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(r => `
                <tr data-rid="${r.id}">
                  ${state.batchMode ? `<td><input type="checkbox" class="rCheck" ${state.selected.has(r.id)?'checked':''}/></td>` : ''}
                  <td>${r.id}</td>
                  <td class="ellipsis" style="max-width:200px;" title="${esc(r.input)}">${esc(r.input)}</td>
                  <td class="ellipsis" style="max-width:200px;" title="${esc(r.output)}">${esc(r.output)}</td>
                  <td>${resultTag(r.result)}</td>
                  <td><span class="tag ${r.type==='人工评测'?'tag-info':'tag-gray'}" style="font-size:11px;">${r.type}</span></td>
                  <td>${r.agentVersion}</td>
                  <td>${r.server}</td>
                  <td>${r.pet}</td>
                  <td>${UI.formatShort(r.time)}</td>
                  <td>${r.reviewer}</td>
                  <td class="actions col-action">
                    <button class="btn-text" data-ract="view">查看</button>
                    ${state.batchMode ? '' : '<button class="btn-text" data-ract="add">加入评测集</button>'}
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="${state.batchMode ? 13 : 12}" class="empty"><div class="icon">🔎</div>没有匹配的评测记录</td></tr>`}
            </tbody>
          </table>
        </div>
        <div id="hPager"></div>
      </div>
    `;

    document.getElementById('hPager').appendChild(UI.pager({
      total: records.length, page: state.page, pageSize: state.pageSize,
      onChange: p => { state.page = p; render($main); }
    }));

    // R1: 多选下拉事件绑定
    bindMultiSelect('fType', state, 'types', typeOpts);
    bindMultiSelect('fResult', state, 'results', resultOpts);
    bindMultiSelect('fServer', state, 'servers', ['全选', ...pcfg.servers]);
    bindMultiSelect('fPet', state, 'pets', ['全选', ...pcfg.pets]);
    bindMultiSelect('fVer', state, 'agentVersions', ['全选', ...pcfg.agents]);

    document.getElementById('btnFilter').onclick = () => {
      state.keyword = document.getElementById('fKW').value;
      state.dateFrom = document.getElementById('fFrom').value;
      state.dateTo = document.getElementById('fTo').value;
      state.page = 1;
      render($main);
    };
    document.getElementById('btnReset').onclick = () => {
      state = { types:['全选'], results:['全选'], servers:['全选'], pets:['全选'], agentVersions:['全选'], keyword:'', dateFrom:'', dateTo:'', page:1, pageSize:20, batchMode:false, selected:new Set() };
      render($main);
    };

    const $btnBatch = document.getElementById('btnBatch');
    if ($btnBatch) $btnBatch.onclick = () => { state.batchMode = true; state.selected.clear(); render($main); };
    const $btnBatchCancel = document.getElementById('btnBatchCancel');
    if ($btnBatchCancel) $btnBatchCancel.onclick = () => { state.batchMode = false; state.selected.clear(); render($main); };
    const $btnBatchAdd = document.getElementById('btnBatchAdd');
    if ($btnBatchAdd) $btnBatchAdd.onclick = () => {
      if (state.selected.size === 0) return UI.toast('请先选择记录', 'error');
      const picked = MockDB.historyRecords.filter(r => state.selected.has(r.id));
      addRecordsToDataset(picked, () => { state.batchMode = false; state.selected.clear(); render($main); });
    };

    const $checkAll = document.getElementById('checkAll');
    if ($checkAll) {
      $checkAll.onchange = () => {
        if ($checkAll.checked) pageList.forEach(r => state.selected.add(r.id));
        else pageList.forEach(r => state.selected.delete(r.id));
        render($main);
      };
      $checkAll.checked = pageList.length > 0 && pageList.every(r => state.selected.has(r.id));
    }

    $main.querySelectorAll('tr[data-rid]').forEach(tr => {
      const id = tr.dataset.rid;
      const r = MockDB.historyRecords.find(x => x.id === id);
      const cb = tr.querySelector('.rCheck');
      if (cb) cb.onchange = () => { if (cb.checked) state.selected.add(r.id); else state.selected.delete(r.id); };
      tr.querySelectorAll('button[data-ract]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          if (btn.dataset.ract === 'view') openDrawer(r);
          else if (btn.dataset.ract === 'add') addRecordsToDataset([r]);
        };
      });
    });
  }

  // R1: 多选下拉事件绑定通用函数
  function bindMultiSelect(id, stateObj, key, allOpts) {
    const wrap = document.getElementById(id + '_wrap');
    const trigger = wrap.querySelector('.ms-filter-trigger');
    const menu = document.getElementById(id + '_menu');
    const textEl = trigger.querySelector('.ms-trigger-text');

    const closeMenu = () => { menu.style.display = 'none'; document.removeEventListener('click', onDoc); };
    const onDoc = (e) => { if (!wrap.contains(e.target)) closeMenu(); };
    trigger.onclick = (e) => {
      e.stopPropagation();
      const open = menu.style.display === 'block';
      // 关闭所有其它打开的下拉
      document.querySelectorAll('.ms-filter-menu').forEach(m => m.style.display = 'none');
      if (!open) { menu.style.display = 'block'; setTimeout(() => document.addEventListener('click', onDoc), 0); }
      else closeMenu();
    };

    menu.querySelectorAll('input[data-val]').forEach(cb => {
      cb.onchange = () => {
        const val = cb.dataset.val;
        if (val === '全选') {
          if (cb.checked) {
            stateObj[key] = ['全选'];
            menu.querySelectorAll('input[data-val]').forEach(x => x.checked = (x.dataset.val === '全选'));
          } else {
            stateObj[key] = [];
            cb.checked = false;
          }
        } else {
          // 取消全选
          const allCb = menu.querySelector('input[data-val="全选"]');
          if (allCb) allCb.checked = false;
          let arr = stateObj[key].filter(x => x !== '全选');
          if (cb.checked) { if (!arr.includes(val)) arr.push(val); }
          else arr = arr.filter(x => x !== val);
          // 如果选了全部非全选项，自动变回全选
          if (arr.length === allOpts.length - 1) { arr = ['全选']; if (allCb) allCb.checked = true; menu.querySelectorAll('input[data-val]').forEach(x => x.checked = true); }
          stateObj[key] = arr;
        }
        const display = stateObj[key].includes('全选') ? '全选' : stateObj[key].join(', ');
        textEl.textContent = display || '请选择';
      };
    });
  }

  function resultTag(r) {
    if (r === 'pass') return '<span class="tag tag-success">通过</span>';
    if (r === 'fail') return '<span class="tag tag-danger">不通过</span>';
    return '<span class="tag tag-gray">未评分</span>';
  }

  // R3-R6: Case 详情 drawer
  function openDrawer(r) {
    const body = document.createElement('div');
    const isAuto = r.type === '自动评测';

    // R3: 基础信息密集
    const infoHtml = `
      <div class="sub-card info-compact" style="margin-bottom:10px;">
        <div class="sub-card-body" style="padding:10px 14px;">
          <div class="info-grid-compact">
            <span><b>项目：</b>${esc(r.project)}</span>
            <span><b>服务器：</b>${esc(r.server)}</span>
            <span><b>桌宠：</b>${esc(r.pet)}</span>
            <span><b>Agent版本：</b>${esc(r.agentVersion)}</span>
            <span><b>评测时间：</b>${esc(r.time)}</span>
            <span><b>评测员：</b>${esc(r.reviewer)}</span>
            <span><b>意图：</b>${esc(r.intent || '-')}</span>
            <span><b>知识来源：</b>${esc(r.knowledgeSource || '-')}</span>
          </div>
        </div>
      </div>
    `;

    // R4: 中间结果卡片（默认展开，可收起）
    const midHtml = `
      <div class="sub-card" id="midCard" style="margin-bottom:10px;">
        <div class="sub-card-title" id="midToggle" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;">
          <span>🧩 中间结果</span>
          <span style="font-size:11px;color:var(--text-4);" id="midToggleHint">点击收起</span>
        </div>
        <div class="sub-card-body" id="midBody">
          <div style="font-size:12px;color:var(--text-3);line-height:1.8;padding:10px 14px;">
            <div><b>意图识别：</b>${esc(intentName(r.intent))}</div>
            <div><b>关键词：</b>${esc(r.input ? r.input.split(/[，？。！, ]+/).slice(0,3).join(', ') : '-')}</div>
            <div><b>知识来源：</b>${esc(r.knowledgeSource || '-')}</div>
          </div>
        </div>
      </div>
    `;

    // R5: 维度评分压缩为小卡片两行平铺
    const scoreKeys = Object.keys(r.scores || {});
    const scoreHtml = scoreKeys.length > 0 ? `
      <div class="sub-card" style="margin-bottom:10px;">
        <div class="sub-card-title">📊 各维度评分</div>
        <div class="sub-card-body">
          <div class="metric-grid-compact">
            ${MockDB.metrics.filter(m => r.scores[m.key]).map(m => {
              const s = r.scores[m.key];
              const cls = s.pass ? 'pass' : 'fail';
              return `
                <div class="metric-mini-card metric-${cls}">
                  <div class="metric-mini-head">
                    <span class="metric-mini-name">${esc(m.name)}</span>
                    ${s.pass ? '<span class="tag metric-pill-pass">通过</span>' : '<span class="tag metric-pill-fail">不通过</span>'}
                  </div>
                  <div class="metric-mini-reason">${esc(s.reason || '')}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
    ` : '<div class="sub-card" style="margin-bottom:10px;"><div class="sub-card-body" style="color:var(--text-4);padding:14px;">无评分数据</div></div>';

    // R6: 评测Prompt 区域
    const promptHtml = `
      <div class="sub-card" style="margin-bottom:10px;">
        <div class="sub-card-title">📝 评测Prompt</div>
        <div class="sub-card-body" style="padding:10px 14px;">
          ${isAuto && r.promptName
            ? `<span class="tag tag-info">${esc(r.promptName)}</span>`
            : '<span style="color:var(--text-4);font-size:12px;">—（人工评测无关联Prompt）</span>'}
        </div>
      </div>
    `;

    // 理想回答
    const idealHtml = `
      <div class="sub-card" style="margin-bottom:10px;">
        <div class="sub-card-title">💡 理想回答</div>
        <div class="sub-card-body" style="padding:10px 14px;">
          ${r.idealAnswer
            ? `<div style="font-size:13px;line-height:1.7;">${esc(r.idealAnswer)}</div>`
            : `<div style="color:var(--text-4);font-size:12px;">未填写</div>`}
        </div>
      </div>
    `;

    body.innerHTML = `
      ${infoHtml}
      <div class="sub-card" style="margin-bottom:10px;">
        <div class="sub-card-title">💬 对话记录</div>
        <div class="sub-card-body">
          <div class="chat-list">
            <div class="chat-item user"><div class="chat-bubble">${esc(r.input)}</div></div>
            <div class="chat-item bot"><div class="chat-bubble">${esc(r.output)}</div></div>
          </div>
        </div>
      </div>
      ${midHtml}
      ${scoreHtml}
      ${idealHtml}
      ${promptHtml}
    `;

    // R3: drawer 标题旁加类型 tag + 通过/不通过 tag
    const typeTag = r.type === '人工评测'
      ? '<span class="tag tag-info" style="margin-left:8px;font-size:11px;">人工评测</span>'
      : '<span class="tag tag-gray" style="margin-left:8px;font-size:11px;">自动评测</span>';
    const passTag = r.result === 'pass'
      ? '<span class="tag tag-success" style="margin-left:4px;font-size:11px;">通过</span>'
      : r.result === 'fail'
        ? '<span class="tag tag-danger" style="margin-left:4px;font-size:11px;">不通过</span>'
        : '<span class="tag tag-gray" style="margin-left:4px;font-size:11px;">未评分</span>';

    const footer = document.createElement('div');
    footer.style.display = 'flex'; footer.style.gap = '8px'; footer.style.justifyContent = 'flex-end';
    footer.innerHTML = `<button class="btn btn-primary" id="btnAddFromDrawer">加入评测集</button>`;

    const drawer = UI.drawer({ title: `用例详情 · ${r.id}${typeTag}${passTag}`, body, footer, wide: true });

    footer.querySelector('#btnAddFromDrawer').onclick = () => addRecordsToDataset([r]);

    // R4: 中间结果可折叠
    const $midToggle = drawer.$body.querySelector('#midToggle');
    const $midBody = drawer.$body.querySelector('#midBody');
    const $midHint = drawer.$body.querySelector('#midToggleHint');
    if ($midToggle && $midBody) {
      $midToggle.onclick = () => {
        const hidden = $midBody.style.display === 'none';
        $midBody.style.display = hidden ? '' : 'none';
        $midHint.textContent = hidden ? '点击收起' : '点击展开';
      };
    }
  }

  function addRecordsToDataset(records, onDone) {
    const projectDS = MockDB.datasets.filter(d => d.project === MockDB.state.project);
    const m = UI.modal({
      title: records.length > 1 ? `批量加入评测集（${records.length} 条）` : '加入评测集',
      body: `
        <div class="form-row">
          <label class="required">目标评测集</label>
          <select class="input" id="targetDS" style="width:100%;">
            ${projectDS.map(d => `<option value="${d.id}">${d.name}（${d.count}条）</option>`).join('')}
          </select>
        </div>
        <div class="helper-text">将把选中记录的输入/输出整理后加入目标评测集</div>
      `,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className='btn'; cancel.textContent='取消'; cancel.onclick=m.close;
    const ok = document.createElement('button'); ok.className='btn btn-primary'; ok.textContent='确认';
    ok.onclick = () => {
      const did = m.$body.querySelector('#targetDS').value;
      const ds = MockDB.datasets.find(x => x.id === did);
      if (!ds) return UI.toast('目标评测集已不存在', 'error');
      ds.count += records.length;
      ds.updatedAt = new Date().toISOString().replace('T',' ').substring(0,19);
      UI.toast(`已加入评测集 ${ds.name}（${records.length} 条）`, 'success');
      m.close();
      onDone?.();
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  return { render };
})();
