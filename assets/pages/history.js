/* ============== 历史评测管理 ============== */
window.PageHistory = (function () {
  let state = {
    type: 'all',
    result: 'all',
    agentVersion: 'all',
    keyword: '',
    dateFrom: '', dateTo: '',
    page: 1, pageSize: 20,
    batchMode: false,
    selected: new Set(),
  };

  function render($main) {
    const records = MockDB.historyRecords.filter(r => {
      if (state.type !== 'all' && r.type !== state.type) return false;
      if (state.result !== 'all' && r.result !== state.result) return false;
      if (state.agentVersion !== 'all' && r.agentVersion !== state.agentVersion) return false;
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

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">评测历史</h2>
        <span class="page-subtitle">人工/自动评测记录的统一查询入口</span>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <div class="card-body">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;align-items:end;">
            <div>
              <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">评测类型</label>
              <select class="input" id="fType" style="width:100%;">
                <option value="all">全部</option>
                <option value="人工评测" ${state.type==='人工评测'?'selected':''}>人工评测</option>
                <option value="自动评测" ${state.type==='自动评测'?'selected':''}>自动评测</option>
              </select>
            </div>
            <div>
              <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">结果</label>
              <select class="input" id="fResult" style="width:100%;">
                <option value="all">全部</option>
                <option value="pass" ${state.result==='pass'?'selected':''}>通过</option>
                <option value="fail" ${state.result==='fail'?'selected':''}>不通过</option>
                <option value="unrated" ${state.result==='unrated'?'selected':''}>未评分</option>
              </select>
            </div>
            <div>
              <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">Agent 版本</label>
              <select class="input" id="fVer" style="width:100%;">
                <option value="all">全部版本</option>
                ${MockDB.agentVersions.map(v => `<option value="${v}" ${state.agentVersion===v?'selected':''}>${v}</option>`).join('')}
              </select>
            </div>
            <div>
              <label style="font-size:12px;color:var(--text-3);margin-bottom:4px;display:block;">关键词</label>
              <input class="input" id="fKW" style="width:100%;" placeholder="搜索 ID / 输入 / 输出" value="${state.keyword}"/>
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
                <th>输入问题</th>
                <th>Agent输出</th>
                <th style="width:80px">结果</th>
                <th style="width:200px">理想回答</th>
                <th style="width:80px">Agent版本</th>
                <th style="width:80px">服务器</th>
                <th style="width:80px">桌宠</th>
                <th style="width:120px">时间</th>
                <th style="width:100px">评测人</th>
                <th style="width:160px">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(r => `
                <tr data-rid="${r.id}">
                  ${state.batchMode ? `<td><input type="checkbox" class="rCheck" ${state.selected.has(r.id)?'checked':''}/></td>` : ''}
                  <td>${r.id}</td>
                  <td class="ellipsis" title="${r.input}">${r.input}</td>
                  <td class="ellipsis" title="${r.output}">${r.output}</td>
                  <td>${resultTag(r.result)}</td>
                  <td class="ellipsis" title="${r.idealAnswer||'—'}">${r.idealAnswer || '—'}</td>
                  <td>${r.agentVersion}</td>
                  <td>${r.server}</td>
                  <td>${r.pet}</td>
                  <td>${UI.formatShort(r.time)}</td>
                  <td>${r.reviewer}</td>
                  <td class="actions">
                    <button class="btn-text" data-ract="view">查看</button>
                    ${state.batchMode ? '' : '<button class="btn-text" data-ract="add">加入评测集</button>'}
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="${state.batchMode ? 12 : 11}" class="empty"><div class="icon">🔎</div>没有匹配的评测记录，试试调整筛选条件</td></tr>`}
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

    document.getElementById('btnFilter').onclick = () => {
      state.type = document.getElementById('fType').value;
      state.result = document.getElementById('fResult').value;
      state.agentVersion = document.getElementById('fVer').value;
      state.keyword = document.getElementById('fKW').value;
      state.dateFrom = document.getElementById('fFrom').value;
      state.dateTo = document.getElementById('fTo').value;
      state.page = 1;
      render($main);
    };
    document.getElementById('btnReset').onclick = () => {
      state = { type: 'all', result: 'all', agentVersion: 'all', keyword: '', dateFrom: '', dateTo: '', page: 1, pageSize: 20, batchMode: false, selected: new Set() };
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
      addRecordsToDataset(picked, () => {
        state.batchMode = false;
        state.selected.clear();
        render($main);
      });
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

    $main.querySelectorAll('tr[data-rid]').forEach((tr, idx) => {
      const id = tr.dataset.rid;
      const r = MockDB.historyRecords.find(x => x.id === id);
      const cb = tr.querySelector('.rCheck');
      if (cb) cb.onchange = () => {
        if (cb.checked) state.selected.add(r.id);
        else state.selected.delete(r.id);
      };

      tr.querySelectorAll('button[data-ract]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const act = btn.dataset.ract;
          if (act === 'view') openDrawer(r);
          else if (act === 'add') addRecordsToDataset([r]);
        };
      });
      const tdInput = tr.querySelector(state.batchMode ? 'td:nth-child(3)' : 'td:nth-child(2)');
      if (tdInput) tdInput.onclick = () => openDrawer(r);
    });
  }

  function resultTag(r) {
    if (r === 'pass') return '<span class="tag tag-success">通过</span>';
    if (r === 'fail') return '<span class="tag tag-danger">不通过</span>';
    return '<span class="tag tag-gray">未评分</span>';
  }

  function openDrawer(r) {
    const body = document.createElement('div');
    body.innerHTML = `
      <div class="sub-card">
        <div class="sub-card-title">📋 基础信息</div>
        <div class="sub-card-body">
          <div class="info-grid">
            <div class="info-cell"><div class="info-label">项目</div><div class="info-value">${r.project}</div></div>
            <div class="info-cell"><div class="info-label">评测类型</div><div class="info-value">${r.type}</div></div>
            <div class="info-cell"><div class="info-label">Agent版本</div><div class="info-value">${r.agentVersion}</div></div>
            <div class="info-cell"><div class="info-label">人设角色</div><div class="info-value">${r.pet}</div></div>
            <div class="info-cell"><div class="info-label">服务器</div><div class="info-value">${r.server}</div></div>
            <div class="info-cell"><div class="info-label">结果</div><div class="info-value">${resultTag(r.result)}</div></div>
            <div class="info-cell"><div class="info-label">评测时间</div><div class="info-value">${r.time}</div></div>
            <div class="info-cell"><div class="info-label">评测员</div><div class="info-value">${r.reviewer}</div></div>
          </div>
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">💬 对话记录</div>
        <div class="sub-card-body">
          <div class="chat-list">
            <div class="chat-item user"><div class="chat-bubble">${r.input}</div></div>
            <div class="chat-item bot"><div class="chat-bubble">${r.output}</div></div>
          </div>
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">📊 各维度评分</div>
        <div class="sub-card-body">
          ${MockDB.metrics.map(m => {
            const s = r.scores[m.key];
            if (!s) return '';
            return `
              <div class="score-card">
                <div>
                  <div class="score-name">${m.icon||''} ${m.name}</div>
                  <div class="score-reason">${s.reason||''}</div>
                </div>
                ${s.pass ? '<span class="tag tag-success">通过</span>' : '<span class="tag tag-danger">不通过</span>'}
              </div>
            `;
          }).join('') || '<div style="color:var(--text-4);">无评分</div>'}
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">💡 理想回答</div>
        <div class="sub-card-body">
          ${r.idealAnswer
            ? `<div style="font-size:13px;line-height:1.7;">${r.idealAnswer}</div>`
            : `<div style="border:1px dashed var(--border);padding:12px;text-align:center;color:var(--text-4);border-radius:var(--radius-sm);">未填写理想回答</div>`}
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">📝 评测 Prompt</div>
        <div class="sub-card-body">
          ${r.promptName ? `<span class="tag tag-info">${r.promptName} v${r.promptVersion}</span>` : '<span style="color:var(--text-4);">—</span>'}
        </div>
      </div>
    `;

    const footer = document.createElement('div');
    footer.style.display = 'flex'; footer.style.gap = '8px'; footer.style.justifyContent = 'flex-end';
    footer.innerHTML = `<button class="btn btn-primary" id="btnAddFromDrawer">加入评测集</button>`;
    UI.drawer({ title: `用例详情 · ${r.id}`, body, footer, wide: true });
    footer.querySelector('#btnAddFromDrawer').onclick = () => addRecordsToDataset([r]);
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