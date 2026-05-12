/* ============== Prompt 管理 ============== */
window.PagePrompt = (function () {
  let state = { keyword: '', creator: 'all', page: 1, pageSize: 10 };

  function render($main) {
    const filtered = MockDB.prompts.filter(p =>
      (!state.keyword || p.name.includes(state.keyword) || p.description.includes(state.keyword)) &&
      (state.creator === 'all' || p.creator === state.creator)
    );
    const start = (state.page - 1) * state.pageSize;
    const pageList = filtered.slice(start, start + state.pageSize);
    const creators = Array.from(new Set(MockDB.prompts.map(p => p.creator)));

    $main.innerHTML = `
      <div class="page-header"><h2 class="page-title">Prompt 管理</h2></div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="searchbar"><input class="input" id="pSearch" placeholder="搜索名称或描述" value="${state.keyword}" /></div>
            <select class="input" id="pCreator">
              <option value="all" ${state.creator==='all'?'selected':''}>全部创建人</option>
              ${creators.map(c => `<option value="${c}" ${state.creator===c?'selected':''}>${c}</option>`).join('')}
            </select>
          </div>
          <div class="toolbar-right">
            <button class="btn btn-primary" id="btnNewP">+ 新建 Prompt</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th style="width:160px">名称</th>
                <th style="width:80px">版本</th>
                <th>描述</th>
                <th style="width:140px">更新时间</th>
                <th style="width:80px">更新人</th>
                <th style="width:140px">创建时间</th>
                <th style="width:80px">创建人</th>
                <th style="width:80px">评测次数</th>
                <th style="width:200px">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(p => `
                <tr data-pid="${p.id}">
                  <td style="font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:140px;" title="${p.name}">${p.name}</td>
                  <td><span class="tag tag-info">v${p.version}</span></td>
                  <td class="ellipsis" style="max-width:180px;" title="${p.description}">${p.description||'—'}</td>
                  <td>${p.updatedAt}</td>
                  <td>${p.updater}</td>
                  <td>${p.createdAt}</td>
                  <td>${p.creator}</td>
                  <td>${p.evalCount}</td>
                  <td class="actions">
                    <button class="btn-text" data-pact="${p.locked?'view':'edit'}">${p.locked?'详情':'编辑'}</button>
                    <button class="btn-text" data-pact="copy">创建副本</button>
                    <button class="btn-text danger" data-pact="del" ${p.locked?'disabled':''}>删除</button>
                  </td>
                </tr>
              `).join('') || `<tr><td colspan="9" class="empty"><div class="icon">📭</div>暂无数据</td></tr>`}
            </tbody>
          </table>
        </div>
        <div id="pPager"></div>
      </div>
    `;

    document.getElementById('pPager').appendChild(UI.pager({
      total: filtered.length, page: state.page, pageSize: state.pageSize,
      onChange: p => { state.page = p; render($main); }
    }));

    document.getElementById('pSearch').oninput = e => { state.keyword = e.target.value; state.page = 1; render($main); };
    document.getElementById('pCreator').onchange = e => { state.creator = e.target.value; state.page = 1; render($main); };
    document.getElementById('btnNewP').onclick = () => openEdit($main, null);

    $main.querySelectorAll('tr[data-pid]').forEach(tr => {
      const id = tr.dataset.pid;
      const p = MockDB.prompts.find(x => x.id === id);
      tr.querySelectorAll('button[data-pact]').forEach(btn => {
        btn.onclick = () => {
          const act = btn.dataset.pact;
          if (act === 'edit' || act === 'view') openEdit($main, p);
          else if (act === 'copy') copyPrompt($main, p);
          else if (act === 'del') {
            UI.confirm({ title: '确认删除', content: `确认删除 Prompt「${p.name} v${p.version}」？删除后不可恢复。`, okText: '删除', okType: 'danger',
              onOk: () => {
                const idx = MockDB.prompts.findIndex(x => x.id === p.id);
                MockDB.prompts.splice(idx,1);
                UI.toast('已删除', 'success'); render($main);
              }
            });
          }
        };
      });
    });
  }

  function openEdit($main, p) {
    const isNew = !p;
    let prompt = p ? { ...p } : { id: 'P' + String(MockDB.prompts.length+1).padStart(3,'0'), name: '', version: '', description: '', content: '', creator: '张三', updater: '张三', evalCount: 0, locked: false, createdAt: '', updatedAt: '' };
    let dirty = false;

    function renderEdit() {
      $main.innerHTML = `
        <div class="page-header" style="display:flex;align-items:center;gap:12px;">
          <span class="drawer-back" id="pBack" style="font-size:20px;cursor:pointer;">←</span>
          <div style="flex:1;">
            <div style="display:flex;align-items:center;gap:8px;">
              <h2 class="page-title" id="pTitle" contenteditable="${prompt.locked?'false':'true'}" style="margin:0;outline:none;">${prompt.name || '未命名'}</h2>
              ${prompt.locked ? '' : '<span style="cursor:pointer;color:var(--text-4);" id="pEditName">✏️</span>'}
              ${prompt.version ? `<span class="tag tag-info">v${prompt.version}</span>` : `<span class="tag tag-gray">未保存</span>`}
              ${prompt.locked ? `<span class="tag tag-warning">🔒 已锁定 · 只读详情</span>` : ''}
              ${dirty ? `<span style="color:var(--warning);font-size:12px;">● 未保存</span>` : ''}
            </div>
            <div style="font-size:12px;color:var(--text-3);margin-top:4px;display:flex;align-items:center;gap:6px;">
              <span id="pDescText">${prompt.description || (prompt.locked ? '—' : '点击右侧 ✏️ 添加描述')}</span>
              ${prompt.locked ? '' : '<span style="cursor:pointer;color:var(--text-4);" id="pEditDesc">✏️</span>'}
            </div>
          </div>
        </div>

        ${prompt.locked ? `<div class="banner banner-warning">⚠️ 该 Prompt 已被自动评测记录引用 ${prompt.evalCount} 次，已锁定为只读状态。如需修改请使用「创建副本」。</div>` : ''}

        <div class="card" style="overflow:hidden;">
          <div class="toolbar" style="border-bottom:1px solid var(--border);">
            <div class="toolbar-left"><span style="font-size:12px;color:var(--text-3);">Prompt 内容${prompt.locked?'（只读）':''}</span></div>
            <div class="toolbar-right">
              <button class="btn btn-sm" id="btnFull">⛶ 全屏</button>
              <button class="btn btn-sm" id="btnCopy">📋 复制</button>
            </div>
          </div>
          <textarea class="code-editor" id="pContent" ${prompt.locked?'readonly':''} placeholder="在此输入 Prompt 内容...">${prompt.content || ''}</textarea>
        </div>

        <div style="margin-top:12px;display:flex;gap:8px;justify-content:flex-end;">
          <button class="btn" id="btnDoCopy">创建副本</button>
          ${prompt.locked ? '' : '<button class="btn btn-primary" id="btnSave">保存</button>'}
        </div>
      `;

      $main.querySelector('#pBack').onclick = () => {
        if (dirty) {
          UI.confirm({ title: '提示', content: '当前修改尚未保存，确定离开吗？', okText: '离开',
            onOk: () => render($main)
          });
        } else render($main);
      };

      const $title = $main.querySelector('#pTitle');
      const $editName = $main.querySelector('#pEditName');
      if ($editName) $editName.onclick = () => {
        if (prompt.locked) return;
        const input = window.prompt('请输入 Prompt 名称（≤50字）', prompt.name);
        if (input != null && input.trim()) {
          prompt.name = input.trim().substring(0, 50);
          dirty = true;
          $title.textContent = prompt.name;
        }
      };
      $title.oninput = () => { if (!prompt.locked) { prompt.name = $title.textContent.trim(); dirty = true; } };

      const $editDesc = $main.querySelector('#pEditDesc');
      if ($editDesc) $editDesc.onclick = () => {
        if (prompt.locked) return;
        const input = window.prompt('请输入描述（≤200字）', prompt.description);
        if (input != null) {
          prompt.description = input.substring(0,200); dirty = true;
          $main.querySelector('#pDescText').textContent = prompt.description || '点击右侧 ✏️ 添加描述';
        }
      };

      const $content = $main.querySelector('#pContent');
      $content.oninput = () => { if (!prompt.locked) { prompt.content = $content.value; dirty = true; } };

      $main.querySelector('#btnFull').onclick = () => $content.requestFullscreen?.();
      $main.querySelector('#btnCopy').onclick = () => {
        navigator.clipboard?.writeText(prompt.content || '').then(() => UI.toast('已复制', 'success'));
      };
      $main.querySelector('#btnDoCopy').onclick = () => copyPrompt($main, prompt);
      const $btnSave = $main.querySelector('#btnSave');
      if ($btnSave) $btnSave.onclick = () => savePromptDialog();
    }

    function savePromptDialog() {
      if (!prompt.name) return UI.toast('请填写 Prompt 名称', 'error');
      if (!prompt.content) return UI.toast('Prompt 内容不能为空', 'error');
      const m = UI.modal({
        title: '保存 Prompt',
        body: `
          <div class="form-row"><label class="required">版本号 ⓘ <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">格式 a.b.c，每段 0~9999</span></label><input class="input" id="vNum" placeholder="如 1.0.0" value="${prompt.version||''}"/></div>
          <div class="form-row"><label>版本说明</label><textarea class="textarea" id="vDesc" maxlength="200" placeholder="本次更新的说明"></textarea></div>
        `,
        footer: ''
      });
      const cancel = document.createElement('button'); cancel.className='btn'; cancel.textContent='取消'; cancel.onclick = m.close;
      const ok = document.createElement('button'); ok.className='btn btn-primary'; ok.textContent='确定';
      ok.onclick = () => {
        const v = m.$body.querySelector('#vNum').value.trim();
        if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(v)) return UI.toast('版本号格式错误', 'error');
        const segs = v.split('.').map(Number);
        if (segs.some(n => n < 0 || n > 9999)) return UI.toast('每段范围 0~9999', 'error');
        if (MockDB.prompts.some(p => p.name === prompt.name && p.version === v && p.id !== prompt.id)) {
          return UI.toast('版本号已存在，请重新输入', 'error');
        }
        prompt.version = v;
        prompt.updater = '张三';
        const now = new Date().toISOString().replace('T',' ').substring(0,19);
        prompt.updatedAt = now;
        if (isNew) {
          prompt.createdAt = now;
          MockDB.prompts.unshift(prompt);
        }
        UI.toast('保存成功', 'success'); m.close(); dirty = false;
        render($main);
      };
      m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
    }
    renderEdit();
  }

  function copyPrompt($main, p) {
    let n = 1; while (MockDB.prompts.some(x => x.name === `${p.name}_副本${n}`)) n++;
    const m = UI.modal({
      title: '创建副本',
      body: `
        <div class="form-row"><label class="required">名称</label><input class="input" id="cpName" value="${p.name}_副本${n}"/></div>
        <div class="form-row"><label>描述</label><textarea class="textarea" id="cpDesc">${p.description||''}</textarea></div>
        <div class="form-row"><label class="required">版本号</label><input class="input" id="cpVer" value="${p.version||'1.0.0'}"/></div>
        <div class="form-row"><label>版本说明</label><textarea class="textarea" id="cpVerDesc"></textarea></div>
      `,
      footer: ''
    });
    const cancel = document.createElement('button'); cancel.className='btn'; cancel.textContent='取消'; cancel.onclick = m.close;
    const ok = document.createElement('button'); ok.className='btn btn-primary'; ok.textContent='确认';
    ok.onclick = () => {
      const name = m.$body.querySelector('#cpName').value.trim();
      const ver = m.$body.querySelector('#cpVer').value.trim();
      if (!name || !ver) return UI.toast('请填写必填项', 'error');
      if (!/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(ver)) return UI.toast('版本号格式错误', 'error');
      if (MockDB.prompts.some(x => x.name === name && x.version === ver)) return UI.toast('该名称+版本已存在', 'error');
      const now = new Date().toISOString().replace('T',' ').substring(0,19);
      const newP = { ...p, id: 'P' + String(MockDB.prompts.length+1).padStart(3,'0'),
        name, description: m.$body.querySelector('#cpDesc').value, version: ver,
        evalCount: 0, locked: false,
        creator: '张三', updater: '张三', createdAt: now, updatedAt: now };
      MockDB.prompts.unshift(newP);
      UI.toast('副本创建成功', 'success'); m.close();
      openEdit($main, newP);
    };
    m.$footer.appendChild(cancel); m.$footer.appendChild(ok);
  }

  return { render };
})();
