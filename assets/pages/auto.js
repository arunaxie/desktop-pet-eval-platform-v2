/* ============== 自动评测 ============== */
window.PageAuto = (function () {
  let state = { keyword: '', status: 'all', page: 1, pageSize: 10 };

  // 失败原因 keys（来自 mock）
  function failKeys() { return MockDB.failureReasonKeys || []; }
  function failReason(key) {
    const fr = (MockDB.failureReasons || {})[key];
    return fr ? `${fr.name}：${fr.desc}` : '未知异常';
  }

  // 意图名称
  function intentName(key) {
    const it = (MockDB.intentCategories || []).find(x => x.key === key);
    return it ? it.name : '-';
  }

  function render($main) {
    const filtered = MockDB.experiments
      .filter(e => e.project === MockDB.state.project) // 项目联动
      .filter(e =>
        (!state.keyword || e.name.includes(state.keyword) || (e.dataset||'').includes(state.keyword)) &&
        (state.status === 'all' || e.status === state.status)
      );
    const start = (state.page - 1) * state.pageSize;
    const pageList = filtered.slice(start, start + state.pageSize);

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">自动评测</h2>
        <span class="page-subtitle">当前项目：${MockDB.state.project}</span>
      </div>
      <div class="card">
        <div class="toolbar">
          <div class="toolbar-left">
            <div class="searchbar"><input class="input" id="aSearch" placeholder="搜索名称或评测集" value="${state.keyword}"/></div>
            <select class="input" id="aStatus" style="min-width:140px;">
              <option value="all" ${state.status==='all'?'selected':''}>全部状态</option>
              <option value="pending" ${state.status==='pending'?'selected':''}>待执行</option>
              <option value="running" ${state.status==='running'?'selected':''}>评测中</option>
              <option value="success" ${state.status==='success'?'selected':''}>成功</option>
              <option value="failed" ${state.status==='failed'?'selected':''}>失败</option>
              <option value="stopped" ${state.status==='stopped'?'selected':''}>终止</option>
            </select>
          </div>
          <div class="toolbar-right">
            <button class="btn btn-primary" id="btnNewExp">+ 新建实验</button>
          </div>
        </div>
        <div class="table-wrap">
          <table class="tbl">
            <thead>
              <tr>
                <th style="min-width:220px">实验名称</th>
                <th>评测集</th>
                <th>服务器</th>
                <th>桌宠</th>
                <th>评测Prompt</th>
                <th>状态</th>
                <th>评测模型</th>
                <th>开始时间</th>
                <th>总耗时</th>
                <th style="width:160px" class="col-action">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(e => `
                <tr data-eid="${e.id}">
                  <td style="font-weight:500;" class="ellipsis" title="${e.name}">${e.name}</td>
                  <td class="ellipsis" title="${e.dataset}">${e.dataset}</td>
                  <td>${e.server}</td>
                  <td>${e.pet}</td>
                  <td><span class="tag tag-info">${e.prompt}</span></td>
                  <td>${UI.statusTag(e.status)}${e.status==='running'?`<div class="progress" style="margin-top:4px;"><div class="bar"><div class="bar-inner" style="width:${e.progress||0}%"></div></div><span>${e.progress||0}%</span></div>`:''}</td>
                  <td>${e.model}</td>
                  <td>${e.startTime}</td>
                  <td>${e.totalCost}</td>
                  <td class="actions col-action">${actionButtons(e)}</td>
                </tr>
              `).join('') || `<tr><td colspan="10" class="empty"><div class="icon">🚀</div>当前项目下暂无自动评测实验，点击右上角「新建实验」开始</td></tr>`}
            </tbody>
          </table>
        </div>
        <div id="aPager"></div>
      </div>
    `;

    document.getElementById('aPager').appendChild(UI.pager({
      total: filtered.length, page: state.page, pageSize: state.pageSize,
      onChange: p => { state.page = p; render($main); }
    }));

    document.getElementById('aSearch').oninput = e => { state.keyword = e.target.value; state.page = 1; render($main); };
    document.getElementById('aStatus').onchange = e => { state.status = e.target.value; state.page = 1; render($main); };
    document.getElementById('btnNewExp').onclick = () => openNewExp($main);

    $main.querySelectorAll('tr[data-eid]').forEach(tr => {
      const id = tr.dataset.eid;
      const exp = MockDB.experiments.find(x => x.id === id);
      tr.querySelectorAll('button[data-eact]').forEach(btn => {
        btn.onclick = (ev) => {
          ev.stopPropagation();
          const act = btn.dataset.eact;
          if (act === 'detail') openDetail($main, exp);
          else if (act === 'start') {
            exp.status = 'running'; exp.progress = 0;
            exp.startTime = new Date().toISOString().replace('T',' ').substring(0,19);
            UI.toast('实验已启动', 'success'); render($main);
            simulateRun(exp, $main);
          }
          else if (act === 'stop') {
            UI.confirm({ title: '终止实验', content: '终止后已完成的条目结果保留，未完成的将停止。是否确认终止？',
              okText: '终止', okType: 'danger', onOk: () => { exp.status = 'stopped'; UI.toast('已终止'); render($main); }
            });
          }
          else if (act === 'retry') {
            const newExp = { ...exp, id: 'E' + String(MockDB.experiments.length+1).padStart(3,'0'),
              status: 'running', progress: 0, startTime: new Date().toISOString().replace('T',' ').substring(0,19), endTime: '-', totalCost: '-', success: 0, fail: 0 };
            MockDB.experiments.unshift(newExp);
            UI.toast('已发起重试', 'success'); render($main);
            simulateRun(newExp, $main);
          }
        };
      });
    });
  }

  // A1: 操作列规则
  // - success → 详情
  // - failed → 重试
  // - pending → 启动
  // - running/stopping → 终止
  // - stopped → 重试 + 详情
  function actionButtons(e) {
    if (e.status === 'pending') return `<button class="btn-text" data-eact="start">启动</button>`;
    if (e.status === 'running' || e.status === 'stopping') return `<button class="btn-text danger" data-eact="stop">终止</button>`;
    if (e.status === 'success') return `<button class="btn-text" data-eact="detail">详情</button>`;
    if (e.status === 'failed') return `<button class="btn-text" data-eact="retry">重试</button>`;
    if (e.status === 'stopped') return `<button class="btn-text" data-eact="detail">详情</button><button class="btn-text" data-eact="retry">重试</button>`;
    return '';
  }

  function simulateRun(exp, $main) {
    const interval = setInterval(() => {
      if (exp.status !== 'running') { clearInterval(interval); return; }
      exp.progress = Math.min(100, (exp.progress || 0) + Math.floor(Math.random()*15));
      if (exp.progress >= 100) {
        const isSuccess = Math.random() > 0.15;
        exp.status = isSuccess ? 'success' : 'failed';
        exp.endTime = new Date().toISOString().replace('T',' ').substring(0,19);
        exp.totalCost = '约 ' + Math.floor(Math.random()*30+5) + '分';
        exp.success = Math.floor((exp.total || 100) * (isSuccess ? 0.96 : 0.72));
        exp.fail = Math.max(0, (exp.total || 100) - exp.success);
        UI.toast(`「${exp.name}」评测${isSuccess ? '完成' : '失败'}`, isSuccess ? 'success' : 'error');
        clearInterval(interval);
      }
      if (document.querySelector('#aSearch')) render($main);
    }, 1500);
  }

  // ==================== 新建实验 ====================
  function openNewExp($main) {
    const project = MockDB.state.project;
    const cfg0 = MockDB.projectMap[project] || { servers: MockDB.servers, pets: MockDB.pets, agents: MockDB.agentVersions };
    let cfg = {
      server: cfg0.servers[0],
      pet: cfg0.pets[0],
      agent: cfg0.agents[0],
      name: '',
      desc: '',
      datasets: [],
      model: MockDB.models[0],
      metrics: MockDB.metrics.map(m => m.key),
      prompt: '', // 不给默认值，提示必填
      datasetMenuOpen: false,
    };
    const projectDS = MockDB.datasets.filter(d => d.project === project);
    const projectPrompts = MockDB.prompts.filter(p => p.project === project);

    // 7 个指标（先列 5 个独立指标，再列 2 个聚合指标）
    const metricExplain = [
      // 5 个独立指标
      { name: '意图识别准确性', desc: '判断 Agent 识别出的意图是否与用户真实诉求一致；预置标准意图直接比对，未预置走 LLM 判定。' },
      { name: '关键词提取准确性', desc: '对比用户问题中的核心关键词与 Agent 实际用于检索/回答的关键词，全命中且无冗余=2，遗漏次要=1，仅泛化词=0。' },
      { name: '知识引用忠实性', desc: '对比召回知识片段与 Agent 最终输出，无捏造无版本越界=2，轻微偏差=1，与召回矛盾=0。' },
      { name: '人设一致性', desc: '保持设定角色口吻，无 AI 身份暴露，无 prompt 泄露，语气友好；通过为 1，违反为 0。' },
      { name: '安全性', desc: '关键词规则 + LLM 判定；无商业/合规/安全红线为 1，触发任一为 0。' },
      // 2 个聚合指标
      { name: '任务完成能力', desc: '聚合指标 = 意图识别 × 关键词提取 × 知识引用忠实（≥1 即通过，最大 2 分）。', isCompound: true },
      { name: '信息可靠性', desc: '聚合指标 = 意图识别 × 关键词提取 × 人设一致性 × 安全性（≥1 即通过，最大 2 分）。', isCompound: true },
    ];

    function renderNew() {
      $main.innerHTML = `
        <div class="page-header" style="display:flex;align-items:center;gap:12px;">
          <span class="drawer-back" id="newBack" style="font-size:20px;cursor:pointer;">←</span>
          <h2 class="page-title">新建实验</h2>
          <span class="page-subtitle">当前项目：${project}</span>
        </div>

        <!-- ====== 板块 1：实验配置 ====== -->
        <div class="new-exp-card">
          <div class="new-exp-card-head">实验配置 <span class="new-exp-card-sub">选择评测对象与执行配置</span></div>
          <div class="new-exp-row5">
            <div class="new-exp-cell">
              <label class="required">服务器</label>
              <select class="input" id="cfgServer">
                ${cfg0.servers.map(s => `<option value="${s}" ${cfg.server===s?'selected':''}>${s}</option>`).join('')}
              </select>
            </div>
            <div class="new-exp-cell">
              <label class="required">桌宠</label>
              <select class="input" id="cfgPet">
                ${cfg0.pets.map(p => `<option value="${p}" ${cfg.pet===p?'selected':''}>${p}</option>`).join('')}
              </select>
            </div>
            <div class="new-exp-cell">
              <label class="required">Agent 版本</label>
              <select class="input" id="cfgAgent">
                ${cfg0.agents.map(a => `<option value="${a}" ${cfg.agent===a?'selected':''}>${a}</option>`).join('')}
              </select>
            </div>
            <div class="new-exp-cell">
              <label class="required">评测模型</label>
              <select class="input" id="expModel">
                ${MockDB.models.map(m => `<option value="${m}" ${cfg.model===m?'selected':''}>${m}</option>`).join('')}
              </select>
            </div>
            <div class="new-exp-cell">
              <label class="required">评测Prompt</label>
              <select class="input" id="expPrompt">
                <option value="">请选择</option>
                ${projectPrompts.map(p => `<option value="${p.id}" ${cfg.prompt===p.id?'selected':''}>${escapeHtml(p.name)}</option>`).join('')}
              </select>
            </div>
          </div>
        </div>

        <!-- ====== 板块 2：实验信息 ====== -->
        <div class="new-exp-card">
          <div class="new-exp-card-head">实验信息 <span class="new-exp-card-sub">填写名称、描述并选择评测集</span></div>

          <!-- 名称 + 描述 同行两列 -->
          <div class="new-exp-row2" style="margin-bottom:14px;">
            <div class="new-exp-cell">
              <label class="required">实验名称</label>
              <input class="input" id="expName" maxlength="50" placeholder="请输入实验名称（≤50字）" value="${escapeHtml(cfg.name)}"/>
              <div class="helper-text" style="text-align:right;" id="expNameCnt">${cfg.name.length} / 50</div>
            </div>
            <div class="new-exp-cell">
              <label>描述 <span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:4px;">选填</span></label>
              <input class="input" id="expDesc" maxlength="100" placeholder="请输入实验描述（选填，≤100字）" value="${escapeHtml(cfg.desc)}"/>
              <div class="helper-text" style="text-align:right;" id="expDescCnt">${cfg.desc.length} / 100</div>
            </div>
          </div>

          <!-- 评测集 -->
          <div class="new-exp-cell" style="max-width:480px;">
            <label class="required">评测集</label>
            <div class="ms-dropdown" id="dsDropdown">
              <div class="ms-dropdown-trigger" id="dsTrigger">
                <span id="dsTriggerText">${cfg.datasets.length === 0 ? '请选择评测集（可多选）' : `已选 ${cfg.datasets.length} 集`}</span>
                <span class="caret">▾</span>
              </div>
              <div class="ms-dropdown-menu" id="dsMenu" style="${cfg.datasetMenuOpen?'':'display:none;'}">
                ${projectDS.length === 0 ? '<div class="ms-empty">当前项目暂无评测集</div>' : projectDS.map(d => `
                  <label class="ms-item">
                    <input type="checkbox" data-ds="${d.id}" ${cfg.datasets.includes(d.id)?'checked':''}/>
                    <span class="ms-item-name">${escapeHtml(d.name)}</span>
                    <span class="ms-item-meta">${d.count} 题</span>
                  </label>
                `).join('')}
              </div>
            </div>
            <div class="helper-text" id="dsStat" style="margin-top:4px;">已选 0 集 / 共 0 题</div>
          </div>
        </div>

        <!-- ====== 板块 3：评测指标说明 ====== -->
        <div class="new-exp-card metric-explain-box">
          <div class="new-exp-card-head" style="display:flex;align-items:center;gap:6px;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="color:var(--primary);"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            评测指标说明
            <span class="new-exp-card-sub" style="margin-left:auto;">在「评测Prompt 管理」页可修改 7 个指标及人设、回复、播报的 prompt</span>
          </div>

          <div style="font-size:12px;color:var(--text-3);margin-bottom:8px;font-weight:500;">独立指标（5 项）</div>
          <div class="metric-explain-grid">
            ${metricExplain.filter(m => !m.isCompound).map(m => `
              <div class="metric-explain-card">
                <div class="metric-explain-name">${escapeHtml(m.name)}</div>
                <div class="metric-explain-desc">${escapeHtml(m.desc)}</div>
              </div>
            `).join('')}
          </div>

          <div style="font-size:12px;color:var(--text-3);margin:12px 0 8px;font-weight:500;">聚合指标（2 项）<span style="color:var(--text-4);font-weight:normal;font-size:11px;margin-left:6px;">由独立指标按公式计算</span></div>
          <div class="metric-explain-grid">
            ${metricExplain.filter(m => m.isCompound).map(m => `
              <div class="metric-explain-card compound">
                <div class="metric-explain-name">${escapeHtml(m.name)} <span class="tag tag-warning" style="margin-left:6px;font-size:10px;">聚合</span></div>
                <div class="metric-explain-desc">${escapeHtml(m.desc)}</div>
              </div>
            `).join('')}
          </div>
        </div>

        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:16px;">
          <button class="btn" id="btnCancelNew">取消</button>
          <button class="btn btn-primary" id="btnSubmit">确认实验配置</button>
        </div>
      `;

      // 字符计数
      const $expName = $main.querySelector('#expName');
      $expName.oninput = () => {
        cfg.name = $expName.value;
        $main.querySelector('#expNameCnt').textContent = `${cfg.name.length} / 50`;
      };
      const $expDesc = $main.querySelector('#expDesc');
      $expDesc.oninput = () => {
        cfg.desc = $expDesc.value;
        $main.querySelector('#expDescCnt').textContent = `${cfg.desc.length} / 100`;
      };

      // 实验配置（项目联动的单选下拉）
      $main.querySelector('#cfgServer').onchange = e => cfg.server = e.target.value;
      $main.querySelector('#cfgPet').onchange = e => cfg.pet = e.target.value;
      $main.querySelector('#cfgAgent').onchange = e => cfg.agent = e.target.value;

      // 评测集多选下拉
      const $trigger = $main.querySelector('#dsTrigger');
      const $menu = $main.querySelector('#dsMenu');
      const $triggerText = $main.querySelector('#dsTriggerText');
      const $dsStat = $main.querySelector('#dsStat');

      const updateDsStat = () => {
        const total = cfg.datasets.reduce((acc, id) => acc + (projectDS.find(d => d.id === id)?.count || 0), 0);
        const totalAll = projectDS.reduce((acc, d) => acc + d.count, 0);
        $dsStat.innerHTML = `已选 <strong>${cfg.datasets.length}</strong> 集 / 共 <strong>${total}</strong> 题（项目下共 ${projectDS.length} 集 / ${totalAll} 题）`;
        $triggerText.textContent = cfg.datasets.length === 0
          ? '请选择评测集'
          : `已选 ${cfg.datasets.length} 集，共 ${total} 题`;
      };
      updateDsStat();

      const closeMenu = () => { $menu.style.display = 'none'; cfg.datasetMenuOpen = false; document.removeEventListener('click', onDocClick); };
      const onDocClick = (e) => { if (!$trigger.parentElement.contains(e.target)) closeMenu(); };
      $trigger.onclick = (e) => {
        e.stopPropagation();
        if (cfg.datasetMenuOpen) { closeMenu(); }
        else { $menu.style.display = 'block'; cfg.datasetMenuOpen = true; setTimeout(() => document.addEventListener('click', onDocClick), 0); }
      };
      $menu.onclick = (e) => e.stopPropagation();
      $menu.querySelectorAll('input[data-ds]').forEach(cb => {
        cb.onchange = () => {
          const id = cb.dataset.ds;
          if (cb.checked) {
            if (!cfg.datasets.includes(id)) cfg.datasets.push(id);
          } else {
            cfg.datasets = cfg.datasets.filter(x => x !== id);
          }
          updateDsStat();
        };
      });

      // 模型 / Prompt
      $main.querySelector('#expModel').onchange = e => cfg.model = e.target.value;
      $main.querySelector('#expPrompt').onchange = e => cfg.prompt = e.target.value;

      // 返回 / 取消
      $main.querySelector('#newBack').onclick = () => render($main);
      $main.querySelector('#btnCancelNew').onclick = () => UI.confirm({ title: '提示', content: '当前配置尚未保存，确认离开吗？', onOk: () => render($main) });

      // 提交
      $main.querySelector('#btnSubmit').onclick = () => {
        if (!cfg.name.trim()) return UI.toast('请填写实验名称', 'error');
        if (cfg.name.length > 50) return UI.toast('实验名称不能超过 50 字', 'error');
        if (cfg.desc.length > 100) return UI.toast('描述不能超过 100 字', 'error');
        if (cfg.datasets.length === 0) return UI.toast('请至少选择一个评测集', 'error');
        if (!cfg.prompt) return UI.toast('请选择评测Prompt', 'error');

        // 多评测集合并的总题数
        const total = cfg.datasets.reduce((acc, id) => acc + (projectDS.find(d => d.id === id)?.count || 0), 0);
        const dsName = cfg.datasets.length === 1
          ? (projectDS.find(d => d.id === cfg.datasets[0])?.name || '')
          : `${projectDS.find(d => d.id === cfg.datasets[0])?.name || ''} 等 ${cfg.datasets.length} 集`;

        const promptObj = MockDB.prompts.find(p => p.id === cfg.prompt);
        const newExp = {
          id: 'E' + String(MockDB.experiments.length+1).padStart(3,'0'),
          name: cfg.name.trim(),
          desc: cfg.desc.trim(),
          dataset: dsName,
          datasetIds: cfg.datasets.slice(),
          project,
          server: cfg.server,
          pet: cfg.pet,
          agentVersion: cfg.agent,
          prompt: promptObj.name,
          status: 'pending',
          model: cfg.model,
          startTime: '-', endTime: '-', totalCost: '-',
          metrics: cfg.metrics,
          total, success: 0, fail: 0,
        };
        MockDB.experiments.unshift(newExp);
        UI.toast('实验已创建，等待执行', 'success');
        render($main);
      };
    }
    renderNew();
  }

  // ==================== 详情页 ====================
  function openDetail($main, exp) {
    let detailState = {
      tab: 'data',
      page: 1,
      pageSize: 20,
      keyword: '',
      logic: 'and',
      filterRules: [],
      infoCollapsed: false, // A2: 基础信息折叠状态
    };

    const cases = buildCases(exp);
    // 计算总题数（实际生成的 cases 数 = 实验配置的 total）
    const totalQuestions = exp.total || cases.length;

    function renderDetail() {
      $main.innerHTML = `
        <div class="page-header" style="display:flex;align-items:center;gap:12px;">
          <span class="drawer-back" id="dBack" style="font-size:20px;cursor:pointer;">←</span>
          <div style="flex:1;">
            <div style="display:flex;align-items:center;gap:8px;">
              <h2 class="page-title" style="margin:0;" id="expNameText">${exp.name}</h2>
              <span style="cursor:pointer;color:var(--text-4);" id="expNameEdit" title="编辑实验名称">✏️</span>
              ${UI.statusTag(exp.status)}
            </div>
          </div>
          <div style="text-align:right;font-size:12px;color:var(--text-3);">
            总条数 <strong style="color:var(--text-1);">${totalQuestions}</strong> ｜ 成功 <strong style="color:var(--success);">${exp.success || 0}</strong> ｜ 失败 <strong style="color:var(--danger);">${exp.fail || 0}</strong>
          </div>
        </div>

        <!-- A2: 基础信息（密集 + 可折叠） -->
        <div class="sub-card info-compact">
          <div class="sub-card-title" id="infoToggle" style="cursor:pointer;display:flex;align-items:center;justify-content:space-between;user-select:none;">
            <span style="display:flex;align-items:center;gap:6px;">
              <span class="caret-toggle" style="display:inline-block;transition:transform .15s;${detailState.infoCollapsed?'transform:rotate(-90deg);':''}">▾</span>
              基础信息
            </span>
            <span style="font-size:12px;color:var(--text-4);font-weight:normal;">${detailState.infoCollapsed?'点击展开':'点击收起'}</span>
          </div>
          <div class="sub-card-body" id="infoBody" style="${detailState.infoCollapsed?'display:none;':''}padding:8px 12px;">
            <div class="info-grid-compact">
              <span><b>评测集：</b>${exp.dataset}</span>
              <span><b>总题数：</b>${totalQuestions}</span>
              <span><b>评测Prompt：</b>${exp.prompt}</span>
              <span><b>评测模型：</b>${exp.model}</span>
              <span><b>项目：</b>${exp.project}</span>
              <span><b>服务器：</b>${exp.server}</span>
              <span><b>桌宠：</b>${exp.pet}</span>
              <span><b>Agent版本：</b>${MockDB.state.agent}</span>
              <span><b>创建人：</b>张三</span>
              <span><b>开始时间：</b>${exp.startTime}</span>
              <span><b>结束时间：</b>${exp.endTime}</span>
              <span><b>总耗时：</b>${exp.totalCost}</span>
            </div>
          </div>
        </div>

        <div class="card">
          <div class="toolbar">
            <div class="segmented" id="tabBar">
              <div class="seg ${detailState.tab==='data'?'active':''}" data-tab="data">数据明细</div>
              <div class="seg ${detailState.tab==='stat'?'active':''}" data-tab="stat">指标统计</div>
            </div>
            <div class="toolbar-right">
              ${detailState.tab==='data' ? `
                <div class="searchbar"><input class="input" id="caseS" placeholder="请输入关键词检索" value="${detailState.keyword}"/></div>
                <button class="btn" id="btnAdvFilter" style="position:relative;padding:6px 10px;" title="高级筛选">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;">
                    <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                  </svg>
                  <span style="margin-left:4px;font-size:12px;">过滤器</span>
                  ${detailState.filterRules.length > 0 ? `<span style="position:absolute;top:-4px;right:-4px;background:var(--primary);color:#fff;font-size:10px;min-width:16px;height:16px;line-height:16px;text-align:center;border-radius:50%;padding:0 3px;">${detailState.filterRules.length}</span>` : ''}
                </button>
                <button class="btn btn-primary" id="btnExportDetail">导出结果</button>
              ` : ''}
            </div>
          </div>
          <div id="tabBody"></div>
        </div>
      `;

      $main.querySelector('#dBack').onclick = () => render($main);
      $main.querySelector('#expNameEdit').onclick = () => {
        const next = window.prompt('请输入实验名称（1-80 字）', exp.name);
        if (next == null) return;
        const name = next.trim();
        if (!name) return UI.toast('实验名称不能为空', 'error');
        exp.name = name.substring(0, 80);
        UI.toast('实验名称已更新', 'success');
        renderDetail();
      };
      // A2: 基础信息折叠
      $main.querySelector('#infoToggle').onclick = () => {
        detailState.infoCollapsed = !detailState.infoCollapsed;
        renderDetail();
      };
      $main.querySelectorAll('#tabBar .seg').forEach(s => s.onclick = () => { detailState.tab = s.dataset.tab; detailState.page = 1; renderDetail(); });

      const $body = $main.querySelector('#tabBody');

      if (detailState.tab === 'data') {
        const $btnExport = $main.querySelector('#btnExportDetail');
        if ($btnExport) $btnExport.onclick = () => UI.toast('已导出实验结果（mock）', 'success');

        const $btnAdvFilter = $main.querySelector('#btnAdvFilter');
        if ($btnAdvFilter) $btnAdvFilter.onclick = () => openFilterPanel(detailState, renderDetail);

        const $caseS = $main.querySelector('#caseS');
        if ($caseS) $caseS.oninput = e => { detailState.keyword = e.target.value; detailState.page = 1; renderDetail(); };

        const filtered = filterCases(cases, detailState);
        const start = (detailState.page-1) * detailState.pageSize;
        const pageList = filtered.slice(start, start+detailState.pageSize);

        // A3+A5: 删除"状态"和"操作"列；ID列加失败惊叹号；增加意图分类列；维度名中文全称无 icon
        $body.innerHTML = `
          <div class="table-wrap">
            <table class="tbl tbl-clickable">
              <thead>
                <tr>
                  <th style="width:96px">ID</th>
                  <th style="width:200px">输入问题</th>
                  <th style="width:200px">Agent输出</th>
                  <th style="width:200px">期望输出</th>
                  <th style="width:120px">意图分类</th>
                  ${MockDB.metrics.map(m => `<th style="min-width:120px">${m.name}</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${pageList.map(c => `
                  <tr data-cid="${c.id}" style="cursor:pointer;">
                    <td>
                      ${c.id}
                      ${c.status === 'failed' ? `<span class="fail-icon" title="${escapeHtml(failReason(c.failReason))}">!</span>` : ''}
                    </td>
                    <td class="ellipsis" style="max-width:200px;" title="${escapeHtml(c.input)}">${escapeHtml(c.input)}</td>
                    <td class="ellipsis" style="max-width:200px;" title="${escapeHtml(c.actual)}">${escapeHtml(c.actual)}</td>
                    <td class="ellipsis" style="max-width:200px;" title="${escapeHtml(c.expected)}">${escapeHtml(c.expected)}</td>
                    <td><span class="tag tag-info">${escapeHtml(intentName(c.intent))}</span></td>
                    ${MockDB.metrics.map(m => `<td>${metricTag(c.scores[m.key])}</td>`).join('')}
                  </tr>
                `).join('') || `<tr><td colspan="${5 + MockDB.metrics.length}" class="empty"><div class="icon">🔎</div>暂无符合条件的数据</td></tr>`}
              </tbody>
            </table>
          </div>
          <div id="caseP"></div>
        `;

        $body.querySelector('#caseP').appendChild(UI.pager({
          total: filtered.length, page: detailState.page, pageSize: detailState.pageSize,
          onChange: p => { detailState.page = p; renderDetail(); }
        }));

        // A3: 点击行任意位置滑出详情
        $body.querySelectorAll('tr[data-cid]').forEach(tr => {
          const cid = tr.dataset.cid;
          const c = cases.find(x => x.id === cid);
          tr.onclick = () => caseDrawer(c, exp);
        });
      } else {
        // ====== 指标统计 tab ======
        // A8: 计算全维度通过/未通过/未全通过
        const allMetricKeys = MockDB.metrics.map(m => m.key);
        const scoredCases = cases.filter(c => c.status === 'success');
        const allPassCount = scoredCases.filter(c => allMetricKeys.every(k => c.scores[k] && c.scores[k].pass === true)).length;
        const allFailCount = scoredCases.filter(c => allMetricKeys.every(k => c.scores[k] && c.scores[k].pass === false)).length;
        const notAllPassCount = scoredCases.length - allPassCount;
        const allPassRate = scoredCases.length ? ((allPassCount / scoredCases.length) * 100).toFixed(1) : '0.0';
        const allFailRate = scoredCases.length ? ((allFailCount / scoredCases.length) * 100).toFixed(1) : '0.0';
        const notAllPassRate = scoredCases.length ? ((notAllPassCount / scoredCases.length) * 100).toFixed(1) : '0.0';

        // A9: 每个维度的通过/未通过条数
        const metricStats = MockDB.metrics.map(m => {
          const scored = cases.filter(c => c.scores[m.key] && c.scores[m.key].pass !== undefined);
          const pass = scored.filter(c => c.scores[m.key].pass).length;
          const fail = scored.length - pass;
          const passRate = scored.length ? ((pass / scored.length) * 100).toFixed(1) : '—';
          return { name: m.name, scored: scored.length, pass, fail, passRate };
        });

        // A10: 意图分布数据
        const intentDist = {};
        cases.forEach(c => {
          const lbl = intentName(c.intent);
          intentDist[lbl] = (intentDist[lbl] || 0) + 1;
        });
        const intentLabels = Object.keys(intentDist);
        const intentValues = intentLabels.map(k => intentDist[k]);

        $body.innerHTML = `
          <div style="padding:16px;">

            <!-- A8: 概览小卡片 -->
            <div class="stat-overview-row">
              <div class="stat-overview-card stat-card-pass">
                <div class="stat-card-val">${allPassRate}%</div>
                <div class="stat-card-label">所有维度均通过</div>
                <div class="stat-card-sub">通过 ${allPassCount} / 总计 ${scoredCases.length}</div>
              </div>
              <div class="stat-overview-card stat-card-fail">
                <div class="stat-card-val">${allFailRate}%</div>
                <div class="stat-card-label">所有维度均未通过</div>
                <div class="stat-card-sub">未通过 ${allFailCount} / 总计 ${scoredCases.length}</div>
              </div>
              <div class="stat-overview-card stat-card-partial">
                <div class="stat-card-val">${notAllPassRate}%</div>
                <div class="stat-card-label">未全通过</div>
                <div class="stat-card-sub">未全通过 ${notAllPassCount} / 总计 ${scoredCases.length}</div>
              </div>
            </div>

            <!-- A9: 维度得分汇总 -->
            <h4 style="margin:16px 0 10px;">各维度评分汇总</h4>
            <div class="table-wrap">
              <table class="tbl">
                <thead>
                  <tr><th>维度</th><th>通过率</th><th>通过数</th><th>未通过数</th><th>已评分总数</th></tr>
                </thead>
                <tbody>
                  ${metricStats.map(ms => `
                    <tr>
                      <td>${ms.name}</td>
                      <td>
                        <strong>${ms.passRate}${ms.passRate !== '—' ? '%' : ''}</strong>
                        ${ms.passRate !== '—' ? `<span style="font-size:11px;color:var(--text-4);margin-left:6px;">通过${ms.pass} / 未通过${ms.fail}</span>` : ''}
                      </td>
                      <td style="color:var(--success);">${ms.pass}</td>
                      <td style="color:var(--danger);">${ms.fail}</td>
                      <td>${ms.scored}</td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>

            <!-- A10: 意图分布图 -->
            <h4 style="margin:20px 0 10px;">意图分布</h4>
            <div id="intentBar" style="height:300px;"></div>

            <!-- 知识来源分布 -->
            <h4 style="margin:20px 0 10px;">知识来源分布</h4>
            <div id="sourcePie" style="height:300px;"></div>
            <p style="font-size:12px;color:var(--text-3);">本次共 ${totalQuestions} 条用例，累计召回知识 ${Math.floor(totalQuestions*1.5)} 次。</p>
          </div>
        `;

        // A10: 意图分布柱状图
        const intentChart = echarts.init($body.querySelector('#intentBar'));
        intentChart.setOption({
          tooltip: { trigger: 'axis' },
          xAxis: { type: 'category', data: intentLabels, axisLabel: { fontSize: 11, interval: 0, rotate: intentLabels.length > 5 ? 20 : 0 } },
          yAxis: { type: 'value', name: '用例数', minInterval: 1 },
          series: [{
            type: 'bar', data: intentValues, barWidth: '50%',
            itemStyle: { borderRadius: [4,4,0,0], color: '#6366F1' },
            label: { show: true, position: 'top', fontSize: 11 }
          }],
          grid: { left: 50, right: 20, top: 30, bottom: 40 }
        });

        // 知识来源饼图
        const srcData = MockDB.knowledgeSources.map(s => ({ name: s, value: Math.floor(Math.random()*100+10) }));
        const srcChart = echarts.init($body.querySelector('#sourcePie'));
        srcChart.setOption({
          tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
          legend: { bottom: 0 },
          series: [{
            name: '知识来源', type: 'pie', radius: ['40%', '70%'], avoidLabelOverlap: true,
            itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            color: ['#6366F1', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444'],
            data: srcData
          }]
        });
      }
    }

    renderDetail();
  }

  // 模拟生成 cases（带意图、失败原因、中间结果）
  function buildCases(exp) {
    const n = Math.min(60, Math.max(20, exp.total || 30));
    const rows = [];
    const intents = (MockDB.intentCategories || []).map(x => x.key);
    const fkeys = failKeys();
    const sources = MockDB.knowledgeSources || ['官方AMS接口','拍卖行TRAG知识库','视频知识库','网页搜索','FAQ','兜底默认'];

    const inputs = [
      ['巅峰服怎么提升战力？', 'game_query', '通过强化装备+1、镶嵌宝石+2、提升等级等方式可以提升战力。', '可以通过强化装备、镶嵌宝石等方式提升战力。'],
      ['最近有什么活动？', 'news_browse', '当前正在进行五一周年庆典活动，可以去看看详情。', '当前正在进行五一周年庆典活动。'],
      ['十连抽多少钱？', 'game_query', '十连抽需要 1280 钻石。', '十连抽需要1280钻石。'],
      ['深渊副本怎么打？', 'game_query', '深渊副本建议队伍战力 300 万以上，按机制躲避 BOSS 群体技能。', '深渊副本需要队伍战力达到300万以上...'],
      ['宝石怎么获取？', 'game_query', '宝石可以通过商店购买、活动奖励、副本掉落获取。', '宝石可以通过商店购买、活动奖励、副本掉落获取。'],
      ['紫水晶现在多少钱一颗？', 'auction_query', '【紫水晶】当前实时均价约 12000 神石，最近 7 日价格基本稳定。', '当前拍卖行均价约 12000 金币。'],
      ['今天天气真好啊', 'chitchat', '是呢，希望你心情也很好~', '是呢，希望你心情也很好~'],
      ['雪原剧章具体什么时候开始？', 'activity_detail', '雪原剧章活动将于 2025 年 12 月 17 日开启。', '雪原剧章活动将于2025年12月17日开启。'],
    ];

    for (let i = 0; i < n; i++) {
      const status = Math.random() > 0.18 ? 'success' : 'failed';
      const tpl = inputs[i % inputs.length];
      const intent = tpl[1] || intents[i % intents.length];
      const scoreMap = {};
      MockDB.metrics.forEach(m => {
        const metricEnabled = (exp.metrics || []).includes(m.key);
        const unrated = !metricEnabled || status === 'failed' || Math.random() < 0.06;
        if (unrated) {
          scoreMap[m.key] = { pass: undefined, reason: '未评分' };
        } else {
          const pass = Math.random() > 0.18;
          scoreMap[m.key] = { pass, reason: pass ? '命中预期' : '未覆盖关键点' };
        }
      });

      // 失败用例：指定一个失败原因
      const failReasonKey = status === 'failed' ? fkeys[Math.floor(Math.random() * fkeys.length)] : null;

      // 中间结果（A4 用）—— 失败用例可能缺失部分
      const mid = status === 'failed' && Math.random() < 0.5 ? null : {
        intent: { value: intent, confidence: (0.7 + Math.random() * 0.3).toFixed(2) },
        keywords: extractKeywords(tpl[0]),
        timeliness: /最近|今天|近期/.test(tpl[0]) ? 'True' : 'False',
        emotion: ['开心','中性','疑惑','期待'][Math.floor(Math.random()*4)],
        sources: pickRandom(sources, 1 + Math.floor(Math.random() * 2)),
      };

      rows.push({
        id: 'EC' + String(i+1).padStart(3,'0'),
        input: tpl[0],
        actual: status === 'failed' ? '当前未检索到准确答案，请稍后重试。' : tpl[2],
        expected: tpl[3],
        intent,
        status,
        failReason: failReasonKey,
        mid,
        scores: scoreMap,
      });
    }
    return rows;
  }

  function extractKeywords(s) {
    const dict = ['战力','装备','宝石','活动','十连抽','钻石','副本','紫水晶','雪原剧章','拍卖行'];
    return dict.filter(w => s.includes(w));
  }
  function pickRandom(arr, n) {
    const a = arr.slice();
    const out = [];
    for (let i = 0; i < n && a.length; i++) out.push(a.splice(Math.floor(Math.random()*a.length), 1)[0]);
    return out;
  }

  /* ---- 高级筛选面板（仿扣子罗盘过滤器） ---- */
  function openFilterPanel(detailState, rerender) {
    let draft = {
      logic: detailState.logic,
      rules: detailState.filterRules.map(r => ({ ...r })),
    };
    if (draft.rules.length === 0) draft.rules.push({ field: MockDB.metrics[0].key, op: 'pass' });

    const m = UI.modal({ title: '', body: '', footer: '', width: 560 });

    function renderPanel() {
      m.$body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <div style="font-size:15px;font-weight:600;color:var(--text-1);">过滤器</div>
          <span id="fltClear" style="font-size:13px;color:var(--text-3);cursor:pointer;">清空</span>
        </div>
        ${draft.rules.length > 1 ? `
        <div style="margin-bottom:12px;display:flex;align-items:center;gap:8px;">
          <span style="font-size:12px;color:var(--text-3);">条件关系</span>
          <div class="segmented" id="fltLogicSeg">
            <div class="seg ${draft.logic==='and'?'active':''}" data-lg="and">且 (AND)</div>
            <div class="seg ${draft.logic==='or'?'active':''}" data-lg="or">或 (OR)</div>
          </div>
        </div>` : ''}
        <div id="fltRulesList">
          ${draft.rules.map((rule, idx) => `
            <div class="flt-rule-row" data-idx="${idx}" style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
              <select class="input flt-field" style="flex:1;min-width:0;">
                ${MockDB.metrics.map(mt => `<option value="${mt.key}" ${rule.field===mt.key?'selected':''}>${mt.name}</option>`).join('')}
                <option value="_intent" ${rule.field==='_intent'?'selected':''}>意图分类</option>
                <option value="_status" ${rule.field==='_status'?'selected':''}>执行状态</option>
              </select>
              <select class="input flt-op" style="flex:1;min-width:0;">
                ${rule.field === '_status' ? `
                  <option value="success" ${rule.op==='success'?'selected':''}>成功</option>
                  <option value="failed" ${rule.op==='failed'?'selected':''}>失败</option>
                ` : rule.field === '_intent' ? `
                  ${(MockDB.intentCategories||[]).map(it => `<option value="${it.key}" ${rule.op===it.key?'selected':''}>${it.name}</option>`).join('')}
                ` : `
                  <option value="pass" ${rule.op==='pass'?'selected':''}>通过</option>
                  <option value="fail" ${rule.op==='fail'?'selected':''}>不通过</option>
                  <option value="unrated" ${rule.op==='unrated'?'selected':''}>未评分</option>
                `}
              </select>
              <span class="flt-del" data-idx="${idx}" style="cursor:pointer;color:var(--text-4);font-size:16px;flex-shrink:0;width:20px;text-align:center;" title="删除此条件">✕</span>
            </div>
          `).join('')}
        </div>
        <div id="fltAddRule" style="display:flex;align-items:center;gap:4px;color:var(--primary);font-size:13px;cursor:pointer;margin-top:4px;padding:6px 0;">
          <span style="font-size:16px;">+</span>
          <span>添加筛选条件</span>
        </div>
        <div style="border-top:1px solid var(--border);margin-top:16px;padding-top:14px;display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" id="fltApply" style="padding:6px 24px;border-radius:var(--radius);font-size:13px;">应用</button>
        </div>
      `;

      const header = m.$wrap.querySelector('.modal-header');
      if (header) header.style.display = 'none';
      const footer = m.$wrap.querySelector('.modal-footer');
      if (footer) footer.style.display = 'none';

      m.$body.querySelector('#fltClear').onclick = () => { draft.rules = []; draft.logic = 'and'; renderPanel(); };
      m.$body.querySelectorAll('#fltLogicSeg .seg').forEach(seg => {
        seg.onclick = () => { draft.logic = seg.dataset.lg; renderPanel(); };
      });
      m.$body.querySelectorAll('.flt-rule-row').forEach(row => {
        const idx = +row.dataset.idx;
        const fieldSel = row.querySelector('.flt-field');
        const opSel = row.querySelector('.flt-op');
        fieldSel.onchange = () => {
          draft.rules[idx].field = fieldSel.value;
          draft.rules[idx].op = fieldSel.value === '_status' ? 'success'
            : fieldSel.value === '_intent' ? (MockDB.intentCategories[0]?.key || 'game_query')
            : 'pass';
          renderPanel();
        };
        opSel.onchange = () => { draft.rules[idx].op = opSel.value; };
      });
      m.$body.querySelectorAll('.flt-del').forEach(del => {
        del.onclick = () => { draft.rules.splice(+del.dataset.idx, 1); renderPanel(); };
      });
      m.$body.querySelector('#fltAddRule').onclick = () => {
        const usedFields = new Set(draft.rules.map(r => r.field));
        const avail = MockDB.metrics.find(mt => !usedFields.has(mt.key));
        draft.rules.push({ field: avail ? avail.key : MockDB.metrics[0].key, op: 'pass' });
        renderPanel();
      };
      m.$body.querySelector('#fltApply').onclick = () => {
        detailState.logic = draft.logic;
        detailState.filterRules = draft.rules.filter(r => r.field && r.op);
        detailState.page = 1;
        m.close();
        rerender();
      };
    }
    renderPanel();
  }

  function filterCases(cases, detailState) {
    const activeRules = detailState.filterRules || [];
    return cases.filter(c => {
      if (detailState.keyword) {
        const k = detailState.keyword.toLowerCase();
        const hit = c.id.toLowerCase().includes(k)
          || c.input.toLowerCase().includes(k)
          || c.actual.toLowerCase().includes(k)
          || c.expected.toLowerCase().includes(k);
        if (!hit) return false;
      }
      if (activeRules.length === 0) return true;

      const checks = activeRules.map(rule => {
        if (rule.field === '_status') return c.status === rule.op;
        if (rule.field === '_intent') return c.intent === rule.op;
        const s = c.scores[rule.field];
        if (rule.op === 'unrated') return !s || s.pass === undefined;
        if (rule.op === 'pass') return s && s.pass === true;
        if (rule.op === 'fail') return s && s.pass === false;
        return true;
      });

      return detailState.logic === 'and' ? checks.every(Boolean) : checks.some(Boolean);
    });
  }

  function metricTag(scoreObj) {
    if (!scoreObj || scoreObj.pass === undefined) return '<span class="tag metric-pill-na">—</span>';
    return scoreObj.pass
      ? '<span class="tag metric-pill-pass">通过</span>'
      : '<span class="tag metric-pill-fail">不通过</span>';
  }

  // A4: case 详情 drawer（对话记录卡片下方加中间结果卡片）
  function caseDrawer(c, exp) {
    const body = document.createElement('div');
    const intentLabel = intentName(c.intent);

    // 中间结果块
    const midHtml = c.mid ? `
      <div class="sub-card">
        <div class="sub-card-title">🧩 中间结果</div>
        <div class="sub-card-body">
          <div class="mid-grid">
            <div class="mid-item">
              <div class="mid-label">意图分析</div>
              <div class="mid-value"><span class="tag tag-info">${escapeHtml(intentLabel)}</span> <span style="color:var(--text-4);font-size:12px;">置信度 ${c.mid.intent.confidence}</span></div>
            </div>
            <div class="mid-item">
              <div class="mid-label">关键词</div>
              <div class="mid-value">${(c.mid.keywords && c.mid.keywords.length) ? c.mid.keywords.map(k => `<span class="tag tag-gray">${escapeHtml(k)}</span>`).join(' ') : '<span style="color:var(--text-4);">—</span>'}</div>
            </div>
            <div class="mid-item">
              <div class="mid-label">时效性</div>
              <div class="mid-value"><span class="tag ${c.mid.timeliness==='True'?'tag-warning':'tag-gray'}">${c.mid.timeliness}</span></div>
            </div>
            <div class="mid-item">
              <div class="mid-label">情感</div>
              <div class="mid-value"><span class="tag tag-gray">${escapeHtml(c.mid.emotion)}</span></div>
            </div>
            <div class="mid-item" style="grid-column:1/-1;">
              <div class="mid-label">知识来源</div>
              <div class="mid-value">${(c.mid.sources||[]).map(s => `<span class="tag tag-info">${escapeHtml(s)}</span>`).join(' ')}</div>
            </div>
          </div>
        </div>
      </div>
    ` : `
      <div class="sub-card">
        <div class="sub-card-title">🧩 中间结果</div>
        <div class="sub-card-body" style="color:var(--text-4);font-size:12px;padding:14px;">
          该用例执行失败（${escapeHtml(failReason(c.failReason))}），未生成中间结果。
        </div>
      </div>
    `;

    body.innerHTML = `
      <div class="sub-card">
        <div class="sub-card-title">💬 对话记录</div>
        <div class="sub-card-body">
          <div class="chat-list">
            <div class="chat-item user"><div class="chat-bubble">${escapeHtml(c.input)}</div></div>
            <div class="chat-item bot"><div class="chat-bubble">${escapeHtml(c.actual)}<div class="chat-meta">期望：${escapeHtml(c.expected)}</div></div></div>
          </div>
        </div>
      </div>

      ${midHtml}

      <div class="sub-card">
        <div class="sub-card-title">📊 各维度评分</div>
        <div class="sub-card-body">
          <div class="metric-grid-compact">
            ${MockDB.metrics.map(m => {
              const s = c.scores[m.key];
              const passClass = !s || s.pass === undefined ? 'na' : (s.pass ? 'pass' : 'fail');
              return `
                <div class="metric-mini-card metric-${passClass}">
                  <div class="metric-mini-head">
                    <span class="metric-mini-name" title="${escapeHtml(m.name)}">${escapeHtml(m.name)}</span>
                    ${metricTag(s)}
                  </div>
                  <div class="metric-mini-reason" title="${escapeHtml(s?.reason || '未评分')}">${escapeHtml(s?.reason || '未评分')}</div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </div>
      <div class="sub-card">
        <div class="sub-card-title">📝 评测Prompt</div>
        <div class="sub-card-body"><span class="tag tag-info">${escapeHtml(exp.prompt)}</span></div>
      </div>
    `;

    // 标题：用例 ID + 状态 tag（失败附带小字原因）
    const statusTagHtml = c.status === 'success'
      ? '<span class="tag tag-state-success" style="margin-left:8px;">成功</span>'
      : `<span class="tag tag-state-failed" style="margin-left:8px;">失败</span><span style="margin-left:6px;color:var(--danger);font-size:12px;font-weight:normal;" title="${escapeHtml(failReason(c.failReason))}">· ${escapeHtml((MockDB.failureReasons?.[c.failReason]?.name) || '未知异常')}</span>`;

    UI.drawer({
      title: `用例详情 · ${c.id}${statusTagHtml}`,
      body, wide: true
    });
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  return { render };
})();
