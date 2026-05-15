/* ============== 评测集管理 ============== */
window.PageDataset = (function () {
  let state = { keyword: '', page: 1, pageSize: 10 };

  // SVG icon: 编辑 / 保存 / 取消
  const ICON_EDIT = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>`;
  const ICON_CHECK = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><polyline points="20 6 9 17 4 12"/></svg>`;
  const ICON_X = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" width="13" height="13"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

  function escHtml(s) {
    return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  // 取出该评测集的"自定义列"键名（除了 input/expected/intent/系统字段）
  function getCustomColumnKeys(cases) {
    const SYS = new Set(['id', 'input', 'expected', 'intent', 'createdAt', 'updatedAt']);
    const keys = new Set();
    cases.forEach(c => Object.keys(c).forEach(k => { if (!SYS.has(k)) keys.add(k); }));
    return Array.from(keys);
  }

  function intentName(key) {
    const it = (MockDB.intentCategories || []).find(x => x.key === key);
    return it ? it.name : (key || '-');
  }

  function render($main) {
    const list = MockDB.datasets.filter(d => d.project === MockDB.state.project);
    const filtered = list.filter(d => !state.keyword || d.name.includes(state.keyword) || (d.description||'').includes(state.keyword));
    const start = (state.page - 1) * state.pageSize;
    const pageList = filtered.slice(start, start + state.pageSize);

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">评测集管理</h2>
        <span class="page-subtitle">当前项目：${MockDB.state.project}</span>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="searchbar"><input class="input" id="dsSearch" placeholder="按名称/描述搜索" value="${state.keyword}" /></div>
          </div>
          <div class="toolbar-right">
            <button class="btn btn-primary" id="btnNewDS">+ 新建评测集</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th style="width:90px">ID</th>
                <th style="width:260px">名称</th>
                <th style="width:80px">题目数</th>
                <th style="width:90px">评测次数</th>
                <th style="width:160px">创建时间</th>
                <th style="width:160px">更新时间</th>
                <th style="width:220px" class="col-action">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(d => `
                <tr data-id="${d.id}">
                  <td><span class="tag tag-gray">${d.id}</span></td>
                  <td>
                    <div style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px;" title="${d.name}">${d.name}</div>
                    <div style="font-size:11px;color:var(--text-4);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px;" title="${d.description}">${d.description}</div>
                  </td>
                  <td><strong>${d.count}</strong></td>
                  <td>${d.evalCount}</td>
                  <td>${d.createdAt}</td>
                  <td>${d.updatedAt}</td>
                  <td class="actions col-action">
                    <button class="btn-text" data-act="detail">查看详情</button>
                    <button class="btn-text" data-act="copy">创建副本</button>
                    ${d.evalCount === 0 ? `<button class="btn-text danger" data-act="del">删除</button>` : ''}
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="7" class="empty"><div class="icon">📭</div>暂无评测集</td></tr>`}
            </tbody>
          </table>
        </div>
        <div id="dsPager"></div>
      </div>
    `;

    document.getElementById('dsPager').appendChild(UI.pager({
      total: filtered.length, page: state.page, pageSize: state.pageSize,
      onChange: (p) => { state.page = p; render($main); }
    }));

    document.getElementById('dsSearch').addEventListener('input', (e) => {
      state.keyword = e.target.value; state.page = 1; render($main);
    });
    document.getElementById('btnNewDS').onclick = () => openUploadModal($main);

    $main.querySelectorAll('tr[data-id]').forEach(tr => {
      const id = tr.dataset.id;
      const ds = MockDB.datasets.find(x => x.id === id);
      tr.querySelectorAll('button[data-act]').forEach(btn => {
        btn.onclick = (e) => {
          e.stopPropagation();
          const act = btn.dataset.act;
          if (act === 'detail') openDetail(ds, $main);
          else if (act === 'copy') openCopy(ds, $main);
          else if (act === 'edit') openDetail(ds, $main, { edit: true });
          else if (act === 'del') {
            UI.confirm({
              title: '删除确认', content: `确认删除评测集「${ds.name}」？删除后不可恢复。`,
              okText: '删除', okType: 'danger',
              onOk: () => {
                const idx = MockDB.datasets.findIndex(x => x.id === ds.id);
                MockDB.datasets.splice(idx, 1);
                UI.toast('已删除', 'success'); render($main);
              }
            });
          }
        };
      });
    });
  }

  function openUploadModal($main) {
    const m = UI.modal({
      title: '新建评测集',
      body: `
        <div class="form-row">
          <label class="required">名称 <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">最多 50 字</span></label>
          <input class="input" id="dsName" maxlength="50" placeholder="请输入评测集名称（≤50字）" />
          <div class="helper-text" id="dsNameCount" style="text-align:right;">0 / 50</div>
        </div>
        <div class="form-row">
          <label>描述 <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">选填，最多 200 字</span></label>
          <textarea class="textarea" id="dsDesc" maxlength="200" placeholder="请输入描述（选填，≤200字）"></textarea>
          <div class="helper-text" id="dsDescCount" style="text-align:right;">0 / 200</div>
        </div>
        <div class="form-row">
          <label class="required">上传文件</label>
          <div class="upload-area" id="dsUpload">
            <div class="up-icon">📎</div>
            <div>点击上传文件，支持 CSV、XLSX、XLS、JSON 格式</div>
            <div class="helper-text">大小 100MB 以内</div>
            <div id="upFileName" style="margin-top:8px;color:var(--primary);"></div>
          </div>
        </div>
      `,
      footer: ''
    });
    const cancel = document.createElement('button');
    cancel.className = 'btn'; cancel.textContent = '取消'; cancel.onclick = m.close;
    const ok = document.createElement('button');
    ok.className = 'btn btn-primary'; ok.textContent = '确认';
    ok.onclick = () => {
      const name = m.$body.querySelector('#dsName').value.trim();
      const desc = m.$body.querySelector('#dsDesc').value.trim();
      if (!name) return UI.toast('请填写名称', 'error');
      if (name.length > 50) return UI.toast('名称不能超过 50 字', 'error');
      if (desc.length > 200) return UI.toast('描述不能超过 200 字', 'error');
      if (MockDB.datasets.some(d => d.name === name && d.project === MockDB.state.project)) {
        return UI.toast('该名称已存在，请修改', 'error');
      }
      const newId = '#' + String(MockDB.datasets.length + 100).padStart(5, '0');
      const now = new Date().toISOString().replace('T',' ').substring(0,19);
      MockDB.datasets.unshift({
        id: newId, name, description: desc, count: Math.floor(Math.random()*200) + 50, evalCount: 0,
        project: MockDB.state.project, createdAt: now, updatedAt: now
      });
      UI.toast('创建成功', 'success');
      m.close(); render($main);
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);

    // 字数实时统计
    const $name = m.$body.querySelector('#dsName');
    const $nameCount = m.$body.querySelector('#dsNameCount');
    $name.oninput = () => { $nameCount.textContent = `${$name.value.length} / 50`; };
    const $desc = m.$body.querySelector('#dsDesc');
    const $descCount = m.$body.querySelector('#dsDescCount');
    $desc.oninput = () => { $descCount.textContent = `${$desc.value.length} / 200`; };

    m.$body.querySelector('#dsUpload').onclick = () => {
      m.$body.querySelector('#upFileName').textContent = '✓ test_dataset.xlsx (218 条数据)';
    };
  }

  function openCopy(ds, $main) {
    let copyN = 1;
    while (MockDB.datasets.some(d => d.name === `${ds.name}_副本${copyN}`)) copyN++;
    const m = UI.modal({
      title: '创建副本',
      body: `<div class="form-row"><label class="required">名称</label><input class="input" id="copyName" value="${ds.name}_副本${copyN}" /></div>`,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = '取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className = 'btn btn-primary'; ok.textContent = '确认';
    ok.onclick = () => {
      const name = m.$body.querySelector('#copyName').value.trim();
      if (!name) return UI.toast('请填写名称', 'error');
      if (MockDB.datasets.some(d => d.name === name && d.project === MockDB.state.project)) return UI.toast('该名称已存在', 'error');
      const newId = '#' + String(MockDB.datasets.length + 100).padStart(5,'0');
      const now = new Date().toISOString().replace('T',' ').substring(0,19);
      const copy = { ...ds, id: newId, name, evalCount: 0, createdAt: now, updatedAt: now };
      MockDB.datasets.unshift(copy);
      UI.toast('副本创建成功', 'success'); m.close();
      openDetail(copy, $main);
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  // 详情页（将主区域替换为详情视图）
  function openDetail(ds, $main, opts = {}) {
    const cases = JSON.parse(JSON.stringify(MockDB.sampleCases)); // 模拟数据
    const locked = ds.evalCount > 0;
    let detailState = {
      page: 1, pageSize: 10, keyword: '',
      batchMode: false, selected: new Set(), cases,
      editingName: false, draftName: '',
      editingDesc: false, draftDesc: '',
    };

    const renderDetail = () => {
      const filtered = detailState.cases.filter(c => !detailState.keyword || c.input.includes(detailState.keyword) || c.expected.includes(detailState.keyword));
      const start = (detailState.page - 1) * detailState.pageSize;
      const pageList = filtered.slice(start, start + detailState.pageSize);
      const customCols = getCustomColumnKeys(detailState.cases);

      // D2: 名称展示/编辑
      const nameBlock = detailState.editingName
        ? `
          <div style="display:flex;align-items:center;gap:6px;">
            <input class="input" id="dsNameInput" maxlength="25" value="${escHtml(detailState.draftName)}" style="font-size:18px;font-weight:600;width:360px;" />
            <span style="font-size:11px;color:var(--text-4);" id="dsNameCnt">${detailState.draftName.length} / 25</span>
            <button class="icon-btn" id="dsSaveName" title="保存">${ICON_CHECK}</button>
            <button class="icon-btn" id="dsCancelName" title="取消" style="color:var(--text-3);">${ICON_X}</button>
          </div>
        `
        : `
          <div style="display:flex;align-items:center;gap:6px;">
            <h2 class="page-title" style="margin:0;">${escHtml(ds.name)}</h2>
            <button class="icon-btn" id="dsEditName" title="编辑名称（≤25字）">${ICON_EDIT}</button>
            ${locked ? `<span class="tag tag-warning" style="margin-left:6px;">已锁定</span>` : ''}
          </div>
        `;

      // D2: 描述展示/编辑
      const descBlock = detailState.editingDesc
        ? `
          <div style="display:flex;align-items:flex-start;gap:6px;margin-top:6px;">
            <textarea class="textarea" id="dsDescInput" maxlength="100" style="min-height:54px;width:520px;font-size:12px;">${escHtml(detailState.draftDesc)}</textarea>
            <span style="font-size:11px;color:var(--text-4);" id="dsDescCnt">${detailState.draftDesc.length} / 100</span>
            <button class="icon-btn" id="dsSaveDesc" title="保存">${ICON_CHECK}</button>
            <button class="icon-btn" id="dsCancelDesc" title="取消" style="color:var(--text-3);">${ICON_X}</button>
          </div>
        `
        : `
          <div style="display:flex;align-items:center;gap:6px;margin-top:4px;font-size:12px;color:var(--text-4);">
            <span>${escHtml(ds.description) || '（暂无描述）'}</span>
            <button class="icon-btn" id="dsEditDesc" title="编辑描述（≤100字）" style="color:var(--text-4);">${ICON_EDIT}</button>
            <span style="margin-left:8px;">· 创建于 ${ds.createdAt} · 更新于 ${ds.updatedAt}</span>
          </div>
        `;

      $main.innerHTML = `
        <div class="page-header" style="display:flex;align-items:flex-start;gap:8px;">
          <span class="drawer-back" id="dsBack" style="font-size:20px;cursor:pointer;line-height:30px;">←</span>
          <div style="flex:1;">
            ${nameBlock}
            ${descBlock}
          </div>
        </div>
        <div class="card">
          <div class="toolbar">
            <div class="toolbar-left">
              <div class="searchbar"><input class="input" id="caseSearch" placeholder="搜索输入/输出" value="${escHtml(detailState.keyword)}" /></div>
              <span style="color:var(--text-4);font-size:12px;">数据量：${detailState.cases.length}</span>
            </div>
            <div class="toolbar-right" id="caseToolbarRight"></div>
          </div>
          <div class="table-wrap">
            <table class="tbl">
              <thead>
                <tr>
                  ${detailState.batchMode ? '<th style="width:30px"><input type="checkbox" id="checkAll"/></th>' : ''}
                  <th style="width:80px">ID</th>
                  <th style="width:220px">输入问题</th>
                  <th style="width:220px">正确答案</th>
                  <th style="width:120px">意图分类</th>
                  ${customCols.map(k => `<th style="width:80px">${escHtml(k)}</th>`).join('')}
                  <th style="width:160px">创建时间</th>
                  ${!locked && !detailState.batchMode ? '<th style="width:120px" class="col-action">操作</th>' : ''}
                </tr>
              </thead>
              <tbody>
                ${pageList.map(c => `
                  <tr data-cid="${c.id}" ${detailState.batchMode ? 'class="batch-row" style="cursor:pointer;"' : ''}>
                    ${detailState.batchMode ? `<td><input type="checkbox" class="caseCheck" ${detailState.selected.has(c.id)?'checked':''}/></td>` : ''}
                    <td>${c.id}</td>
                    <td class="ellipsis" style="max-width:220px;" title="${escHtml(c.input)}">${escHtml(c.input)}</td>
                    <td class="ellipsis" style="max-width:220px;" title="${escHtml(c.expected)}">${escHtml(c.expected)}</td>
                    <td><span class="tag tag-info">${escHtml(intentName(c.intent))}</span></td>
                    ${customCols.map(k => `<td>${escHtml(c[k]) || '-'}</td>`).join('')}
                    <td>${c.createdAt}</td>
                    ${!locked && !detailState.batchMode ? `<td class="actions col-action">
                      <button class="btn-text" data-cact="edit">编辑</button>
                      <button class="btn-text danger" data-cact="del">删除</button>
                    </td>` : ''}
                  </tr>
                `).join('') || `<tr><td colspan="${5 + customCols.length + (detailState.batchMode?1:0) + (!locked && !detailState.batchMode?1:0)}" class="empty"><div class="icon">📭</div>暂无数据</td></tr>`}
              </tbody>
            </table>
          </div>
          <div id="casePager"></div>
        </div>
      `;
      const tbar = $main.querySelector('#caseToolbarRight');
      if (detailState.batchMode) {
        tbar.innerHTML = `
          <span style="color:var(--text-3);font-size:12px;">已选 ${detailState.selected.size} 条</span>
          <button class="btn" id="btnCancelBatch">取消选择</button>
          <button class="btn" id="btnBatchExport">导出数据</button>
          <button class="btn btn-danger" id="btnBatchDel" ${locked?'disabled title="已参加评测，不可删除"':''}>删除</button>
        `;
        tbar.querySelector('#btnCancelBatch').onclick = () => { detailState.batchMode = false; detailState.selected.clear(); renderDetail(); };
        tbar.querySelector('#btnBatchExport').onclick = () => {
          const n = detailState.selected.size > 0 ? detailState.selected.size : detailState.cases.length;
          if (n === 0) return UI.toast('暂无可导出的数据', 'error');
          exportDialog(n, detailState.selected.size > 0 ? '所选' : '全部');
        };
        const $btnDel = tbar.querySelector('#btnBatchDel');
        if (!locked) $btnDel.onclick = () => {
          if (detailState.selected.size === 0) return UI.toast('请先选择数据', 'error');
          UI.confirm({ title: '批量删除', content: `确认删除 ${detailState.selected.size} 条用例？`, okText: '删除', okType: 'danger',
            onOk: () => {
              detailState.cases = detailState.cases.filter(c => !detailState.selected.has(c.id));
              detailState.selected.clear(); detailState.batchMode = false;
              UI.toast('删除成功', 'success'); renderDetail();
            }
          });
        };
        const $checkAll = $main.querySelector('#checkAll');
        $checkAll.onchange = () => {
          if ($checkAll.checked) pageList.forEach(c => detailState.selected.add(c.id));
          else pageList.forEach(c => detailState.selected.delete(c.id));
          renderDetail();
        };
        // D3: 点击行任意位置切换勾选
        $main.querySelectorAll('tr.batch-row').forEach(tr => {
          tr.onclick = (e) => {
            // 避免点击 checkbox 时双重触发
            if (e.target.classList.contains('caseCheck')) return;
            const cid = tr.dataset.cid;
            if (detailState.selected.has(cid)) detailState.selected.delete(cid);
            else detailState.selected.add(cid);
            renderDetail();
          };
        });
        $main.querySelectorAll('.caseCheck').forEach((cb) => {
          cb.onclick = (e) => { e.stopPropagation(); };
          cb.onchange = () => {
            const tr = cb.closest('tr.batch-row');
            const cid = tr.dataset.cid;
            if (cb.checked) detailState.selected.add(cid); else detailState.selected.delete(cid);
            renderDetail();
          };
        });
      } else {
        tbar.innerHTML = `
          <button class="btn" id="btnBatch">批量选择</button>
          <div class="dropdown-wrap" style="position:relative;display:inline-block;">
            <button class="btn" id="btnAdd">+ 添加数据 ▾</button>
            <div class="dropdown-menu add-data-menu" id="addDataMenu" style="display:none;position:absolute;top:100%;right:0;margin-top:4px;background:#fff;border:1px solid var(--border);border-radius:var(--radius-sm);box-shadow:var(--shadow-md);z-index:10;min-width:140px;padding:4px 0;">
              <div class="dropdown-item" data-add-type="manual" style="padding:8px 14px;font-size:13px;cursor:pointer;display:flex;align-items:center;gap:6px;">✏️ 手动添加</div>
              <div class="dropdown-item" data-add-type="upload" style="padding:8px 14px;font-size:13px;cursor:pointer;display:flex;align-items:center;gap:6px;">📁 上传文件</div>
            </div>
          </div>
          <button class="btn" id="btnExport">导出数据</button>
        `;
        tbar.querySelector('#btnBatch').onclick = () => { detailState.batchMode = true; renderDetail(); };
        tbar.querySelector('#btnExport').onclick = () => exportDialog(detailState.cases.length);

        const $addBtn = tbar.querySelector('#btnAdd');
        const $addMenu = tbar.querySelector('#addDataMenu');
        const closeAddMenu = () => { $addMenu.style.display = 'none'; document.removeEventListener('click', onDocClick); };
        const onDocClick = (e) => { if (!tbar.contains(e.target)) closeAddMenu(); };
        $addBtn.onclick = (e) => {
          e.stopPropagation();
          const open = $addMenu.style.display === 'block';
          if (open) { closeAddMenu(); }
          else { $addMenu.style.display = 'block'; setTimeout(() => document.addEventListener('click', onDocClick), 0); }
        };
        $addMenu.querySelectorAll('.dropdown-item').forEach(item => {
          item.onmouseenter = () => item.style.background = 'var(--bg-hover)';
          item.onmouseleave = () => item.style.background = '';
          item.onclick = (e) => {
            e.stopPropagation();
            closeAddMenu();
            const type = item.dataset.addType;
            if (type === 'manual') addCaseDialog(ds, detailState, renderDetail);
            else if (type === 'upload') uploadCaseDialog(ds, detailState, renderDetail);
          };
        });
      }

      $main.querySelector('#dsBack').onclick = () => render($main);

      /* D2: 名称编辑 */
      const $editName = $main.querySelector('#dsEditName');
      if ($editName) $editName.onclick = () => {
        detailState.editingName = true;
        detailState.draftName = ds.name;
        renderDetail();
        const inp = $main.querySelector('#dsNameInput');
        if (inp) { inp.focus(); inp.select?.(); }
      };
      const $nameInput = $main.querySelector('#dsNameInput');
      if ($nameInput) {
        $nameInput.oninput = () => {
          detailState.draftName = $nameInput.value;
          $main.querySelector('#dsNameCnt').textContent = `${$nameInput.value.length} / 25`;
        };
      }
      const $saveName = $main.querySelector('#dsSaveName');
      if ($saveName) $saveName.onclick = () => {
        const name = (detailState.draftName || '').trim();
        if (!name) return UI.toast('评测集名称不能为空', 'error');
        if (name.length > 25) return UI.toast('名称不能超过 25 字', 'error');
        if (MockDB.datasets.some(d => d.id !== ds.id && d.name === name && d.project === ds.project)) {
          return UI.toast('该名称已存在', 'error');
        }
        ds.name = name;
        ds.updatedAt = new Date().toISOString().replace('T',' ').substring(0,19);
        detailState.editingName = false;
        UI.toast('名称已更新', 'success');
        renderDetail();
      };
      const $cancelName = $main.querySelector('#dsCancelName');
      if ($cancelName) $cancelName.onclick = () => { detailState.editingName = false; renderDetail(); };

      /* D2: 描述编辑 */
      const $editDesc = $main.querySelector('#dsEditDesc');
      if ($editDesc) $editDesc.onclick = () => {
        detailState.editingDesc = true;
        detailState.draftDesc = ds.description || '';
        renderDetail();
        const inp = $main.querySelector('#dsDescInput');
        if (inp) inp.focus();
      };
      const $descInput = $main.querySelector('#dsDescInput');
      if ($descInput) {
        $descInput.oninput = () => {
          detailState.draftDesc = $descInput.value;
          $main.querySelector('#dsDescCnt').textContent = `${$descInput.value.length} / 100`;
        };
      }
      const $saveDesc = $main.querySelector('#dsSaveDesc');
      if ($saveDesc) $saveDesc.onclick = () => {
        const desc = (detailState.draftDesc || '').trim();
        if (desc.length > 100) return UI.toast('描述不能超过 100 字', 'error');
        ds.description = desc;
        ds.updatedAt = new Date().toISOString().replace('T',' ').substring(0,19);
        detailState.editingDesc = false;
        UI.toast('描述已更新', 'success');
        renderDetail();
      };
      const $cancelDesc = $main.querySelector('#dsCancelDesc');
      if ($cancelDesc) $cancelDesc.onclick = () => { detailState.editingDesc = false; renderDetail(); };

      $main.querySelector('#caseSearch').oninput = (e) => { detailState.keyword = e.target.value; detailState.page = 1; renderDetail(); };
      const pagerEl = $main.querySelector('#casePager');
      pagerEl.appendChild(UI.pager({ total: filtered.length, page: detailState.page, pageSize: detailState.pageSize, onChange: p => { detailState.page = p; renderDetail(); } }));

      if (!detailState.batchMode && !locked) {
        $main.querySelectorAll('tr[data-cid]').forEach(tr => {
          const cid = tr.dataset.cid;
          const c = detailState.cases.find(x => x.id === cid);
          tr.querySelectorAll('button[data-cact]').forEach(btn => {
            btn.onclick = () => {
              const act = btn.dataset.cact;
              if (act === 'edit') editCaseDialog(c, detailState, renderDetail);
              else if (act === 'del') {
                UI.confirm({ title: '删除确认', content: '确认删除该用例？', okText: '删除', okType: 'danger',
                  onOk: () => {
                    detailState.cases = detailState.cases.filter(x => x.id !== cid);
                    UI.toast('已删除', 'success'); renderDetail();
                  }
                });
              }
            };
          });
        });
      }
    };
    renderDetail();
  }

  function addCaseDialog(ds, detailState, refresh) {
    const customCols = getCustomColumnKeys(detailState.cases);
    const intents = MockDB.intentCategories || [];

    const customRows = customCols.map(k => `
      <div class="form-row">
        <label>${escHtml(k)} <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">选填</span></label>
        <input class="input" data-col="${escHtml(k)}" placeholder="选填，默认空" />
      </div>
    `).join('');

    const m = UI.modal({
      title: '手动添加用例',
      body: `
        <div class="form-row">
          <label class="required">输入问题</label>
          <textarea class="textarea" id="caseInput" placeholder="请输入用户问题"></textarea>
        </div>
        <div class="form-row">
          <label class="required">正确答案</label>
          <textarea class="textarea" id="caseAns" placeholder="请输入期望的答案"></textarea>
        </div>
        <div class="form-row">
          <label class="required">意图分类</label>
          <select class="input" id="caseIntent">
            <option value="">请选择意图分类</option>
            ${intents.map(it => `<option value="${it.key}">${escHtml(it.name)}</option>`).join('')}
          </select>
        </div>
        ${customRows || '<div class="helper-text" style="margin-top:-8px;">该评测集暂无自定义列</div>'}
      `,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = '取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className = 'btn btn-primary'; ok.textContent = '确认';
    ok.onclick = () => {
      const input = m.$body.querySelector('#caseInput').value.trim();
      const ans = m.$body.querySelector('#caseAns').value.trim();
      const intent = m.$body.querySelector('#caseIntent').value;
      if (!input || !ans) return UI.toast('请填写必填项', 'error');
      if (!intent) return UI.toast('请选择意图分类', 'error');
      const now = new Date().toISOString().replace('T',' ').substring(0,19);
      const newCase = {
        id: 'C' + String(detailState.cases.length + 1).padStart(3,'0'),
        input, expected: ans, intent,
        createdAt: now, updatedAt: now
      };
      // 透传自定义列（选填）
      m.$body.querySelectorAll('input[data-col]').forEach(inp => {
        const k = inp.dataset.col;
        const v = inp.value.trim();
        if (v) newCase[k] = v;
      });
      detailState.cases.push(newCase);
      UI.toast('添加成功', 'success');
      m.close(); refresh();
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  function uploadCaseDialog(ds, detailState, refresh) {
    const m = UI.modal({
      title: '上传文件添加用例',
      body: `
        <div class="form-row">
          <label class="required">上传文件</label>
          <div class="upload-area" id="addUpload">
            <div class="up-icon">📎</div>
            <div>点击上传文件，支持 CSV、XLSX、XLS、JSON 格式</div>
            <div class="helper-text">大小 100MB 以内</div>
            <div id="addUpFileName" style="margin-top:8px;color:var(--primary);"></div>
          </div>
        </div>
        <div class="helper-text" style="line-height:1.7;">
          ⚠️ 文件需包含必填列：<strong>输入问题(input)</strong>、<strong>正确答案(expected_output)</strong>、<strong>意图分类(intent)</strong><br/>
          其他自定义列须与当前评测集列结构一致；新增用例将打上当前时间戳作为 created_at。
        </div>
      `,
      footer: ''
    });
    let uploaded = false;
    const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = '取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className = 'btn btn-primary'; ok.textContent = '确认';
    ok.onclick = () => {
      if (!uploaded) return UI.toast('请先选择上传文件', 'error');
      const addN = Math.floor(Math.random() * 30) + 5;
      const now = new Date().toISOString().replace('T',' ').substring(0,19);
      const baseLen = detailState.cases.length;
      const customCols = getCustomColumnKeys(detailState.cases);
      const intents = MockDB.intentCategories || [];
      for (let i = 0; i < addN; i++) {
        const intent = intents[Math.floor(Math.random() * intents.length)] || { key: 'game_query' };
        const newCase = {
          id: 'C' + String(baseLen + i + 1).padStart(3, '0'),
          input: `（导入用例 ${i+1}）巅峰服怎么提升战力？`,
          expected: `通过强化装备、镶嵌宝石等方式提升战力。`,
          intent: intent.key,
          createdAt: now, updatedAt: now
        };
        // 透传已有自定义列（用占位值）
        customCols.forEach(k => { newCase[k] = '导入'; });
        detailState.cases.push(newCase);
      }
      UI.toast(`已新增 ${addN} 条数据`, 'success');
      m.close();
      refresh();
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);

    m.$body.querySelector('#addUpload').onclick = () => {
      uploaded = true;
      m.$body.querySelector('#addUpFileName').textContent = '✓ append_cases.xlsx (' + (Math.floor(Math.random()*30)+5) + ' 条数据)';
    };
  }

  function editCaseDialog(c, detailState, refresh) {
    const customCols = getCustomColumnKeys(detailState.cases);
    const intents = MockDB.intentCategories || [];

    const customRows = customCols.map(k => `
      <div class="form-row">
        <label>${escHtml(k)} <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">选填</span></label>
        <input class="input" data-col="${escHtml(k)}" value="${escHtml(c[k] || '')}" />
      </div>
    `).join('');

    const m = UI.modal({
      title: '编辑用例',
      body: `
        <div class="form-row"><label class="required">输入问题</label><textarea class="textarea" id="caseInput">${escHtml(c.input)}</textarea></div>
        <div class="form-row"><label class="required">正确答案</label><textarea class="textarea" id="caseAns">${escHtml(c.expected)}</textarea></div>
        <div class="form-row">
          <label class="required">意图分类</label>
          <select class="input" id="caseIntent">
            <option value="">请选择意图分类</option>
            ${intents.map(it => `<option value="${it.key}" ${c.intent===it.key?'selected':''}>${escHtml(it.name)}</option>`).join('')}
          </select>
        </div>
        ${customRows}
      `,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = '取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className = 'btn btn-primary'; ok.textContent = '保存';
    ok.onclick = () => {
      const input = m.$body.querySelector('#caseInput').value.trim();
      const ans = m.$body.querySelector('#caseAns').value.trim();
      const intent = m.$body.querySelector('#caseIntent').value;
      if (!input || !ans) return UI.toast('请填写必填项', 'error');
      if (!intent) return UI.toast('请选择意图分类', 'error');
      c.input = input;
      c.expected = ans;
      c.intent = intent;
      m.$body.querySelectorAll('input[data-col]').forEach(inp => {
        const k = inp.dataset.col;
        c[k] = inp.value.trim();
      });
      c.updatedAt = new Date().toISOString().replace('T',' ').substring(0,19);
      UI.toast('保存成功', 'success'); m.close(); refresh();
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  function exportDialog(n, scope) {
    const scopeText = scope ? `（${scope} ${n} 条）` : '';
    const m = UI.modal({
      title: '导出数据',
      body: `
        <div class="form-row"><label>选择导出格式</label>
          <div style="display:flex;gap:12px;margin-top:6px;">
            <label class="checkbox"><input type="radio" name="fmt" value="JSON" checked/>JSON</label>
            <label class="checkbox"><input type="radio" name="fmt" value="CSV"/>CSV</label>
            <label class="checkbox"><input type="radio" name="fmt" value="XLSX"/>XLSX</label>
          </div>
        </div>
        <div class="helper-text">将导出 ${n} 条用例的全部字段${scopeText}</div>
      `,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className = 'btn'; cancel.textContent = '取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className = 'btn btn-primary'; ok.textContent = '确认';
    ok.onclick = () => {
      const fmt = m.$body.querySelector('input[name="fmt"]:checked').value;
      UI.toast(`已导出为 ${fmt} 文件 (mock)`, 'success');
      m.close();
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  return { render };
})();
