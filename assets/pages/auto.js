/* ============== 自动评测 ============== */
window.PageAuto = (function () {
  let state = { keyword: '', status: 'all', page: 1, pageSize: 10 };

  function render($main) {
    const filtered = MockDB.experiments.filter(e =>
      (!state.keyword || e.name.includes(state.keyword) || e.dataset.includes(state.keyword)) &&
      (state.status === 'all' || e.status === state.status)
    );
    const start = (state.page - 1) * state.pageSize;
    const pageList = filtered.slice(start, start + state.pageSize);

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">自动评测</h2>
        <span class="page-subtitle">实验列表 · 仅管理员可见</span>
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
                <th>项目</th>
                <th>服务器</th>
                <th>桌宠</th>
                <th>Prompt</th>
                <th>状态</th>
                <th>评测模型</th>
                <th>开始时间</th>
                <th>总耗时</th>
                <th style="width:220px">操作</th>
              </tr>
            </thead>
            <tbody>
              ${pageList.map(e => `
                <tr data-eid="${e.id}">
                  <td style="font-weight:500;" class="ellipsis" title="${e.name}">${e.name}</td>
                  <td class="ellipsis" title="${e.dataset}">${e.dataset}</td>
                  <td>${e.project}</td>
                  <td>${e.server}</td>
                  <td>${e.pet}</td>
                  <td><span class="tag tag-info">${e.prompt}</span></td>
                  <td>${UI.statusTag(e.status)}${e.status==='running'?`<div class="progress" style="margin-top:4px;"><div class="bar"><div class="bar-inner" style="width:${e.progress||0}%"></div></div><span>${e.progress||0}%</span></div>`:''}</td>
                  <td>${e.model}</td>
                  <td>${e.startTime}</td>
                  <td>${e.totalCost}</td>
                  <td class="actions">${actionButtons(e)}</td>
                </tr>
              `).join('') || `<tr><td colspan="11" class="empty"><div class="icon">🚀</div>还没有自动评测实验，点击右上角「新建实验」开始第一次实验</td></tr>`}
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
        btn.onclick = () => {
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
          else if (act === 'export') UI.toast('已下载 Excel 报告 (mock)', 'success');
        };
      });
    });
  }

  function actionButtons(e) {
    if (e.status === 'pending') return `<button class="btn-text" data-eact="start">启动</button><button class="btn-text" data-eact="detail">详情</button>`;
    if (e.status === 'running' || e.status === 'stopping') return `<button class="btn-text danger" data-eact="stop">终止</button>`;
    if (e.status === 'success') return `<button class="btn-text" data-eact="detail">详情</button><button class="btn-text" data-eact="export">导出</button>`;
    if (e.status === 'failed') return `<button class="btn-text" data-eact="detail">详情</button><button class="btn-text" data-eact="retry">重试</button>`;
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

  function openNewExp($main) {
    let cfg = {
      name: '',
      datasets: [],
      model: MockDB.models[0],
      metrics: MockDB.metrics.map(m => m.key),
      prompt: 'P001',
    };
    const project = MockDB.state.project;
    const projectDS = MockDB.datasets.filter(d => d.project === project);

    function renderNew() {
      $main.innerHTML = `
        <div class="page-header" style="display:flex;align-items:center;gap:12px;">
          <span class="drawer-back" id="newBack" style="font-size:20px;cursor:pointer;">←</span>
          <h2 class="page-title">新建实验</h2>
        </div>
        <div class="exp-section">
          <h4>实验信息</h4>
          <div class="form-row"><label>实验名称（可选，留空自动生成）</label><input class="input" id="expName" placeholder="例：${project}-${MockDB.state.agent}-评测-0509" value="${cfg.name}"/></div>
        </div>
        <div class="exp-section">
          <h4>评测集（必选）</h4>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:8px;">
            ${projectDS.map(d => `
              <label class="checkbox" style="border:1px solid var(--border);padding:8px 10px;border-radius:var(--radius-sm);background:#fff;">
                <input type="checkbox" data-ds="${d.id}" ${cfg.datasets.includes(d.id)?'checked':''}/>
                <span>${d.name} <span style="color:var(--text-4);font-size:11px;">(${d.count}条)</span></span>
              </label>
            `).join('')}
          </div>
          <div style="margin-top:8px;color:var(--text-3);font-size:12px;" id="dsStat">已选 0 集 / 共 0 条题目</div>
        </div>
        <div class="exp-section">
          <h4>评测模型</h4>
          <select class="input" id="expModel">
            ${MockDB.models.map(m => `<option value="${m}" ${cfg.model===m?'selected':''}>${m}</option>`).join('')}
          </select>
        </div>
        <div class="exp-section">
          <h4>评测指标（默认全选）</h4>
          <div class="metric-grid">
            ${MockDB.metrics.map(m => `
              <label class="checkbox" title="${m.desc}">
                <input type="checkbox" data-m="${m.key}" ${cfg.metrics.includes(m.key)?'checked':''}/>
                <span>${m.name} <span style="color:var(--text-4);font-size:11px;">ⓘ</span></span>
              </label>
            `).join('')}
          </div>
        </div>
        <div class="exp-section">
          <h4>Prompt（必选）</h4>
          <select class="input" id="expPrompt">
            ${MockDB.prompts.map(p => `<option value="${p.id}" ${cfg.prompt===p.id?'selected':''}>${p.name} v${p.version}</option>`).join('')}
          </select>
        </div>
        <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;">
          <button class="btn" id="btnCancelNew">取消</button>
          <button class="btn btn-primary" id="btnSubmit">确认实验配置</button>
        </div>
      `;
      const updateStat = () => {
        const sel = Array.from($main.querySelectorAll('input[data-ds]:checked')).map(i => i.dataset.ds);
        cfg.datasets = sel;
        const total = sel.reduce((acc, id) => acc + (projectDS.find(d => d.id === id)?.count || 0), 0);
        $main.querySelector('#dsStat').textContent = `已选 ${sel.length} 集 / 共 ${total} 条题目`;
      };
      $main.querySelectorAll('input[data-ds]').forEach(i => i.onchange = updateStat);
      updateStat();
      $main.querySelectorAll('input[data-m]').forEach(i => i.onchange = e => {
        if (e.target.checked) cfg.metrics.push(e.target.dataset.m);
        else cfg.metrics = cfg.metrics.filter(x => x !== e.target.dataset.m);
        cfg.metrics = Array.from(new Set(cfg.metrics));
        if (cfg.metrics.length === 0) UI.toast('至少保留一个评测指标', 'error');
      });
      $main.querySelector('#expName').oninput = e => cfg.name = e.target.value;
      $main.querySelector('#expModel').onchange = e => cfg.model = e.target.value;
      $main.querySelector('#expPrompt').onchange = e => cfg.prompt = e.target.value;
      $main.querySelector('#newBack').onclick = () => render($main);
      $main.querySelector('#btnCancelNew').onclick = () => UI.confirm({ title: '提示', content: '当前配置尚未保存，确认离开吗？', onOk: () => render($main) });
      $main.querySelector('#btnSubmit').onclick = () => {
        if (cfg.datasets.length === 0) return UI.toast('请至少选择一个评测集', 'error');
        if (!cfg.prompt) return UI.toast('请选择 Prompt', 'error');
        if (cfg.metrics.length === 0) return UI.toast('请至少保留一个评测指标', 'error');
        const dsName = projectDS.find(d => d.id === cfg.datasets[0])?.name || '';
        const dateStr = new Date().toISOString().substring(5,10).replace('-','');
        const name = cfg.name || `${project}-${MockDB.state.agent}-${dsName.split('评测')[0]||'评测'}-${dateStr}`;
        const promptObj = MockDB.prompts.find(p => p.id === cfg.prompt);
        const total = projectDS.find(d => d.id === cfg.datasets[0])?.count || 0;
        const newExp = {
          id: 'E' + String(MockDB.experiments.length+1).padStart(3,'0'),
          name,
          dataset: dsName,
          project,
          server: MockDB.state.server,
          pet: MockDB.state.pet,
          prompt: `${promptObj.name} v${promptObj.version}`,
          status: 'pending',
          model: cfg.model,
          startTime: '-', endTime: '-', totalCost: '-',
          metrics: cfg.metrics,
          total,
          success: 0, fail: 0
        };
        MockDB.experiments.unshift(newExp);
        UI.toast('实验已创建，等待执行', 'success');
        render($main);
      };
    }
    renderNew();
  }

  function openDetail($main, exp) {
    let detailState = {
      tab: 'data',
      page: 1,
      pageSize: 20,
      keyword: '',
      logic: 'and',
      // 动态筛选条件列表，每项 { field: metricKey, op: 'pass'|'fail'|'unrated'|'all' }
      filterRules: [],
    };

    const cases = buildCases(exp);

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
            总条数 <strong style="color:var(--text-1);">${exp.total || cases.length}</strong> ｜ 成功 <strong style="color:var(--success);">${exp.success || 0}</strong> ｜ 失败 <strong style="color:var(--danger);">${exp.fail || 0}</strong>
          </div>
        </div>

        <div class="sub-card">
          <div class="sub-card-title">
            <span>基础信息</span>
          </div>
          <div class="sub-card-body" id="infoBody">
            <div class="info-grid">
              <div class="info-cell"><div class="info-label">评测集</div><div class="info-value">${exp.dataset}</div></div>
              <div class="info-cell"><div class="info-label">评测Prompt</div><div class="info-value">${exp.prompt}</div></div>
              <div class="info-cell"><div class="info-label">评测项目</div><div class="info-value">${exp.project}</div></div>
              <div class="info-cell"><div class="info-label">评测模型</div><div class="info-value">${exp.model}</div></div>
              <div class="info-cell"><div class="info-label">服务器</div><div class="info-value">${exp.server}</div></div>
              <div class="info-cell"><div class="info-label">Agent版本</div><div class="info-value">${MockDB.state.agent}</div></div>
              <div class="info-cell"><div class="info-label">桌宠</div><div class="info-value">${exp.pet}</div></div>
              <div class="info-cell"><div class="info-label">创建人</div><div class="info-value">张三</div></div>
              <div class="info-cell"><div class="info-label">开始时间</div><div class="info-value">${exp.startTime}</div></div>
              <div class="info-cell"><div class="info-label">结束时间</div><div class="info-value">${exp.endTime}</div></div>
              <div class="info-cell"><div class="info-label">总耗时</div><div class="info-value">${exp.totalCost}</div></div>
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
      $main.querySelectorAll('#tabBar .seg').forEach(s => s.onclick = () => { detailState.tab = s.dataset.tab; detailState.page = 1; renderDetail(); });

      const $body = $main.querySelector('#tabBody');

      if (detailState.tab === 'data') {
        // 绑定数据明细 tab 的事件
        const $btnExport = $main.querySelector('#btnExportDetail');
        if ($btnExport) $btnExport.onclick = () => UI.toast('已导出实验结果（mock）', 'success');

        const $btnAdvFilter = $main.querySelector('#btnAdvFilter');
        if ($btnAdvFilter) $btnAdvFilter.onclick = () => openFilterPanel(detailState, renderDetail);

        const $caseS = $main.querySelector('#caseS');
        if ($caseS) $caseS.oninput = e => { detailState.keyword = e.target.value; detailState.page = 1; renderDetail(); };

        const filtered = filterCases(cases, detailState);
        const start = (detailState.page-1) * detailState.pageSize;
        const pageList = filtered.slice(start, start+detailState.pageSize);

        $body.innerHTML = `
          <div class="table-wrap">
            <table class="tbl">
              <thead>
                <tr>
                  <th style="width:80px">ID</th>
                  <th style="width:220px">输入问题</th>
                  <th style="width:220px">Agent输出</th>
                  <th style="width:220px">期望输出</th>
                  <th style="width:90px">状态</th>
                  ${MockDB.metrics.map(m => `<th style="width:96px" title="${m.name}">${m.icon||''} ${m.name.substring(0,4)}</th>`).join('')}
                  <th style="width:80px">操作</th>
                </tr>
              </thead>
              <tbody>
                ${pageList.map(c => `
                  <tr data-cid="${c.id}">
                    <td>${c.id}</td>
                    <td class="ellipsis" title="${escapeHtml(c.input)}">${escapeHtml(c.input)}</td>
                    <td class="ellipsis" title="${escapeHtml(c.actual)}">${escapeHtml(c.actual)}</td>
                    <td class="ellipsis" title="${escapeHtml(c.expected)}">${escapeHtml(c.expected)}</td>
                    <td>${statusTag(c.status)}</td>
                    ${MockDB.metrics.map(m => `<td>${metricTag(c.scores[m.key])}</td>`).join('')}
                    <td><button class="btn-text" data-cact="d">详情</button></td>
                  </tr>
                `).join('') || `<tr><td colspan="${6 + MockDB.metrics.length}" class="empty"><div class="icon">🔎</div>暂无符合条件的数据</td></tr>`}
              </tbody>
            </table>
          </div>
          <div id="caseP"></div>
        `;

        $body.querySelector('#caseP').appendChild(UI.pager({
          total: filtered.length, page: detailState.page, pageSize: detailState.pageSize,
          onChange: p => { detailState.page = p; renderDetail(); }
        }));

        $body.querySelectorAll('tr[data-cid]').forEach(tr => {
          const cid = tr.dataset.cid;
          const c = cases.find(x => x.id === cid);
          tr.querySelector('button[data-cact]').onclick = () => caseDrawer(c, exp);
        });
      } else {
        $body.innerHTML = `
          <div style="padding:16px;">
            <h4 style="margin:0 0 10px;">各维度评分汇总</h4>
            <div class="table-wrap">
              <table class="tbl">
                <thead>
                  <tr><th>维度</th><th>通过率</th><th>平均分</th><th>最高分</th><th>最低分</th></tr>
                </thead>
                <tbody>
                  ${MockDB.metrics.map(m => {
                    const scored = cases.filter(c => c.scores[m.key] && c.scores[m.key].pass !== undefined);
                    const pass = scored.filter(c => c.scores[m.key].pass).length;
                    const passRate = scored.length ? ((pass / scored.length) * 100).toFixed(1) + '%' : '—';
                    return `<tr><td>${m.icon||''} ${m.name}</td><td><strong>${passRate}</strong></td><td>${scored.length? (Math.random()*2+3).toFixed(2):'—'}</td><td>${scored.length?5:'—'}</td><td>${scored.length?Math.floor(Math.random()*3):'—'}</td></tr>`;
                  }).join('')}
                </tbody>
              </table>
            </div>
            <h4 style="margin:20px 0 10px;">知识来源分布</h4>
            <div id="sourcePie" style="height:300px;"></div>
            <p style="font-size:12px;color:var(--text-3);">本次共 ${exp.total || cases.length} 条用例，累计召回知识 ${Math.floor((exp.total || cases.length)*1.5)} 次。</p>
          </div>
        `;
        const data = MockDB.knowledgeSources.map(s => ({ name: s, value: Math.floor(Math.random()*100+10) }));
        const chart = echarts.init($body.querySelector('#sourcePie'));
        chart.setOption({
          tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
          legend: { bottom: 0 },
          series: [{
            name: '知识来源', type: 'pie', radius: ['40%', '70%'], avoidLabelOverlap: true,
            itemStyle: { borderRadius: 4, borderColor: '#fff', borderWidth: 2 },
            label: { show: false },
            color: ['#6366F1', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B', '#EF4444'],
            data
          }]
        });
      }
    }

    renderDetail();
  }

  function buildCases(exp) {
    const n = Math.min(60, Math.max(20, exp.total || 30));
    const rows = [];
    for (let i = 0; i < n; i++) {
      const status = Math.random() > 0.22 ? 'success' : 'failed';
      const scoreMap = {};
      MockDB.metrics.forEach(m => {
        // 实验未启用的指标 or 失败用例可能出现未评分
        const metricEnabled = (exp.metrics || []).includes(m.key);
        const unrated = !metricEnabled || Math.random() < (status === 'failed' ? 0.28 : 0.08);
        if (unrated) {
          scoreMap[m.key] = { pass: undefined, reason: '未评分' };
        } else {
          const pass = Math.random() > (status === 'failed' ? 0.55 : 0.15);
          scoreMap[m.key] = { pass, reason: pass ? '命中预期' : '未覆盖关键点' };
        }
      });
      rows.push({
        id: 'EC' + String(i+1).padStart(3,'0'),
        input: ['巅峰服怎么提升战力？','最近有什么活动？','十连抽多少钱？','深渊副本怎么打？','宝石怎么获取？'][i % 5],
        actual: status === 'failed' ? '当前未检索到准确答案，请稍后重试。' : '通过强化装备+1、镶嵌宝石+2、提升等级等方式可以提升战力。',
        expected: '可以通过强化装备、镶嵌宝石等方式提升战力。',
        status,
        scores: scoreMap,
      });
    }
    return rows;
  }

  /* ---- 高级筛选面板（仿扣子罗盘过滤器） ---- */
  function openFilterPanel(detailState, rerender) {
    // 深拷贝当前筛选条件作为草稿
    let draft = {
      logic: detailState.logic,
      rules: detailState.filterRules.map(r => ({ ...r })),
    };
    if (draft.rules.length === 0) draft.rules.push({ field: MockDB.metrics[0].key, op: 'pass' });

    const m = UI.modal({
      title: '',
      body: '',
      footer: '',
      width: 560,
    });

    function renderPanel() {
      m.$body.innerHTML = `
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:16px;">
          <div style="font-size:15px;font-weight:600;color:var(--text-1);">过滤器</div>
          <span id="fltClear" style="font-size:13px;color:var(--text-3);cursor:pointer;">清空</span>
        </div>

        <!-- 条件之间的逻辑关系 -->
        ${draft.rules.length > 1 ? `
        <div style="margin-bottom:12px;display:flex;align-items:center;gap:8px;">
          <span style="font-size:12px;color:var(--text-3);">条件关系</span>
          <div class="segmented" id="fltLogicSeg">
            <div class="seg ${draft.logic==='and'?'active':''}" data-lg="and">且 (AND)</div>
            <div class="seg ${draft.logic==='or'?'active':''}" data-lg="or">或 (OR)</div>
          </div>
        </div>` : ''}

        <!-- 筛选条件列表 -->
        <div id="fltRulesList">
          ${draft.rules.map((rule, idx) => `
            <div class="flt-rule-row" data-idx="${idx}" style="display:flex;align-items:center;gap:8px;margin-bottom:10px;">
              <select class="input flt-field" style="flex:1;min-width:0;">
                ${MockDB.metrics.map(mt => `<option value="${mt.key}" ${rule.field===mt.key?'selected':''}>${mt.name}</option>`).join('')}
                <option value="_status" ${rule.field==='_status'?'selected':''}>执行状态</option>
              </select>
              <select class="input flt-op" style="flex:1;min-width:0;">
                ${rule.field === '_status' ? `
                  <option value="success" ${rule.op==='success'?'selected':''}>成功</option>
                  <option value="failed" ${rule.op==='failed'?'selected':''}>失败</option>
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

        <!-- 添加筛选条件 -->
        <div id="fltAddRule" style="display:flex;align-items:center;gap:4px;color:var(--primary);font-size:13px;cursor:pointer;margin-top:4px;padding:6px 0;">
          <span style="font-size:16px;">+</span>
          <span>添加筛选条件</span>
        </div>

        <!-- 底部分隔线 + 应用按钮 -->
        <div style="border-top:1px solid var(--border);margin-top:16px;padding-top:14px;display:flex;justify-content:flex-end;">
          <button class="btn btn-primary" id="fltApply" style="padding:6px 24px;border-radius:var(--radius);font-size:13px;">应用</button>
        </div>
      `;

      // 隐藏默认的 modal-header 和 modal-footer
      const header = m.$wrap.querySelector('.modal-header');
      if (header) header.style.display = 'none';
      const footer = m.$wrap.querySelector('.modal-footer');
      if (footer) footer.style.display = 'none';

      // 绑定事件
      // 清空
      m.$body.querySelector('#fltClear').onclick = () => {
        draft.rules = [];
        draft.logic = 'and';
        renderPanel();
      };

      // 逻辑切换
      m.$body.querySelectorAll('#fltLogicSeg .seg').forEach(seg => {
        seg.onclick = () => { draft.logic = seg.dataset.lg; renderPanel(); };
      });

      // 字段/操作修改
      m.$body.querySelectorAll('.flt-rule-row').forEach(row => {
        const idx = +row.dataset.idx;
        const fieldSel = row.querySelector('.flt-field');
        const opSel = row.querySelector('.flt-op');
        fieldSel.onchange = () => {
          draft.rules[idx].field = fieldSel.value;
          // 切换字段后重置 op
          draft.rules[idx].op = fieldSel.value === '_status' ? 'success' : 'pass';
          renderPanel();
        };
        opSel.onchange = () => { draft.rules[idx].op = opSel.value; };
      });

      // 删除条件
      m.$body.querySelectorAll('.flt-del').forEach(del => {
        del.onclick = () => {
          draft.rules.splice(+del.dataset.idx, 1);
          renderPanel();
        };
      });

      // 添加条件
      m.$body.querySelector('#fltAddRule').onclick = () => {
        // 找一个尚未使用的维度
        const usedFields = new Set(draft.rules.map(r => r.field));
        const avail = MockDB.metrics.find(mt => !usedFields.has(mt.key));
        draft.rules.push({ field: avail ? avail.key : MockDB.metrics[0].key, op: 'pass' });
        renderPanel();
      };

      // 应用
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
      // 关键词搜索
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
        if (rule.field === '_status') {
          return c.status === rule.op;
        }
        const s = c.scores[rule.field];
        if (rule.op === 'unrated') return !s || s.pass === undefined;
        if (rule.op === 'pass') return s && s.pass === true;
        if (rule.op === 'fail') return s && s.pass === false;
        return true;
      });

      return detailState.logic === 'and' ? checks.every(Boolean) : checks.some(Boolean);
    });
  }

  function statusTag(status) {
    if (status === 'success') return '<span class="tag tag-state-success">成功</span>';
    if (status === 'failed') return '<span class="tag tag-state-failed">失败</span>';
    return '<span class="tag tag-gray">未知</span>';
  }

  function metricTag(scoreObj) {
    if (!scoreObj || scoreObj.pass === undefined) return '<span class="tag metric-pill-na">—</span>';
    return scoreObj.pass
      ? '<span class="tag metric-pill-pass">通过</span>'
      : '<span class="tag metric-pill-fail">不通过</span>';
  }

  function caseDrawer(c, exp) {
    const body = document.createElement('div');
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
      <div class="sub-card">
        <div class="sub-card-title">📊 状态与各维度评分</div>
        <div class="sub-card-body">
          <div class="score-card" style="margin-bottom:10px;">
            <div><div class="score-name">执行状态</div><div class="score-reason">用例级别执行结果</div></div>
            ${statusTag(c.status)}
          </div>
          ${MockDB.metrics.map(m => {
            const s = c.scores[m.key];
            return `
              <div class="score-card">
                <div>
                  <div class="score-name">${m.icon||''} ${m.name}</div>
                  <div class="score-reason">${s?.reason || '未评分'}</div>
                </div>
                ${metricTag(s)}
              </div>
            `;
          }).join('')}
        </div>
      </div>
      <div class="sub-card">
        <div class="sub-card-title">📝 评测Prompt</div>
        <div class="sub-card-body"><span class="tag tag-info">${exp.prompt}</span></div>
      </div>
    `;
    UI.drawer({ title: `用例详情 · ${c.id}`, body, wide: true });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  return { render };
})();