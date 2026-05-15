/* ============== 统计看板 ============== */
window.PageDashboard = (function () {
  let dashState = {
    evalTypes: ['全选'],
    trendMode: 'all',
    badcaseMetrics: ['全选'],
  };

  const METRIC_KEYS = ['intent','keyword','faithfulness','task','reliable','persona','safety'];

  function esc(s) { return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function intentName(key) {
    const it = (MockDB.intentCategories || []).find(x => x.key === key);
    return it ? it.name : (key || '-');
  }

  function render($main) {
    const project = MockDB.state.project;
    const pcfg = MockDB.projectMap[project] || { agents: MockDB.agentVersions };
    const agentVersions = pcfg.agents.slice().reverse();

    const typeAll = dashState.evalTypes.includes('全选');
    const allRecords = MockDB.historyRecords.filter(r => r.project === project);
    const records = allRecords.filter(r => typeAll || dashState.evalTypes.includes(r.type));

    const totalCount = records.length;
    const passCount = records.filter(r => r.result === 'pass').length;
    const passRate = totalCount > 0 ? (passCount / totalCount * 100) : 0;

    const dimStats = MockDB.metrics.map(m => {
      const valid = records.filter(r => r.scores && r.scores[m.key]);
      const pass = valid.filter(r => r.scores[m.key].pass).length;
      const rate = valid.length > 0 ? (pass / valid.length * 100) : 0;
      return { key: m.key, name: m.name, desc: m.desc, pass, total: valid.length, rate };
    });

    // Badcase 计算
    const bcAll = dashState.badcaseMetrics.includes('全选');
    const bcKeys = bcAll ? METRIC_KEYS : dashState.badcaseMetrics;
    const badcases = records.filter(r => {
      if (!r.scores) return false;
      return bcKeys.some(k => r.scores[k] && r.scores[k].pass === false);
    });
    const badcaseCount = badcases.length;

    // 各意图 badcase 分布
    const intents = (MockDB.intentCategories || []).map(x => x.name);
    const intentBcDist = {};
    intents.forEach(n => { intentBcDist[n] = {}; agentVersions.forEach(v => { intentBcDist[n][v] = 0; }); });
    badcases.forEach(r => {
      const lbl = intentName(r.intent);
      const ver = r.agentVersion;
      if (intentBcDist[lbl] && intentBcDist[lbl][ver] !== undefined) intentBcDist[lbl][ver]++;
    });

    const typeOpts = ['全选', '人工评测', '自动评测'];
    const typeDisplay = dashState.evalTypes.includes('全选') ? '全选' : dashState.evalTypes.join(', ');

    const bcOpts = ['全选', ...METRIC_KEYS];
    const bcOptLabels = { '全选': '全选（任一不通过）' };
    MockDB.metrics.forEach(m => { bcOptLabels[m.key] = m.name; });
    const bcDisplay = dashState.badcaseMetrics.includes('全选')
      ? '全选（7 项任一不通过）'
      : dashState.badcaseMetrics.map(k => bcOptLabels[k] || k).join(', ');

    $main.innerHTML = `
      <div class="page-header" style="display:flex;align-items:baseline;gap:8px;">
        <h2 class="page-title">统计看板</h2>
        <span class="page-subtitle">当前数据为 <strong style="color:var(--primary);">${esc(project)}</strong>，切换顶部项目后联动显示</span>
      </div>

      <!-- 数据范围 -->
      <div style="margin-bottom:12px;display:flex;align-items:center;gap:8px;">
        <span style="font-size:12px;color:var(--text-3);">数据范围</span>
        <div class="ms-dropdown ms-filter" id="dashTypeWrap" style="width:220px;">
          <div class="ms-dropdown-trigger ms-filter-trigger" id="dashTypeTrigger">
            <span class="ms-trigger-text">${esc(typeDisplay)}</span>
            <span class="caret">▾</span>
          </div>
          <div class="ms-dropdown-menu ms-filter-menu" id="dashTypeMenu" style="display:none;">
            ${typeOpts.map(o => `<label class="ms-item"><input type="checkbox" data-val="${esc(o)}" ${dashState.evalTypes.includes(o)?'checked':''}/><span class="ms-item-name">${esc(o)}</span></label>`).join('')}
          </div>
        </div>
        <span style="font-size:11px;color:var(--text-4);">下方所有指标随此筛选联动</span>
      </div>

      <!-- 指标卡片 -->
      <div class="dash-metric-row">
        <div class="dash-metric-card primary">
          <div class="dash-metric-val">${passRate.toFixed(1)}%</div>
          <div class="dash-metric-label">总体通过率</div>
          <div class="dash-metric-sub">通过 ${passCount} / 总 ${totalCount}</div>
        </div>
        ${dimStats.map(ds => `
          <div class="dash-metric-card" title="${esc(ds.desc)}">
            <div class="dash-metric-val">${ds.rate.toFixed(1)}%</div>
            <div class="dash-metric-label">
              ${esc(ds.name)}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="var(--text-4)" stroke-width="2" style="vertical-align:-1px;cursor:help;margin-left:2px;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
            </div>
            <div class="dash-metric-sub">通过 ${ds.pass} / 总 ${ds.total}</div>
          </div>
        `).join('')}
      </div>

      <!-- 维度趋势图（不受 Badcase 配置联动） -->
      <div class="card" style="margin-bottom:12px;">
        <div class="toolbar">
          <h3 style="margin:0;font-size:14px;">维度趋势图 <span style="font-size:11px;color:var(--text-4);font-weight:normal;margin-left:8px;">横轴 = Agent 版本，纵轴 = 通过比例</span></h3>
          <div class="toolbar-right">
            <div class="segmented" id="trendTypeMode">
              <div class="seg ${dashState.trendMode==='all'?'active':''}" data-tm="all">全部</div>
              <div class="seg ${dashState.trendMode==='人工评测'?'active':''}" data-tm="人工评测">人工评测</div>
              <div class="seg ${dashState.trendMode==='自动评测'?'active':''}" data-tm="自动评测">自动评测</div>
            </div>
          </div>
        </div>
        <div id="trendChart" style="height:340px;padding:12px;"></div>
      </div>

      <!-- Badcase 配置区（仅与下方意图分布图联动） -->
      <div class="card" style="margin-bottom:12px;">
        <div style="padding:14px 16px;">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <span style="font-size:13px;font-weight:600;color:var(--text-1);">Badcase 筛选</span>
            <div class="ms-dropdown ms-filter" id="bcWrap" style="width:360px;">
              <div class="ms-dropdown-trigger ms-filter-trigger" id="bcTrigger">
                <span class="ms-trigger-text" title="${esc(bcDisplay)}">${esc(bcDisplay)}</span>
                <span class="caret">▾</span>
              </div>
              <div class="ms-dropdown-menu ms-filter-menu" id="bcMenu" style="display:none;">
                ${bcOpts.map(o => `<label class="ms-item"><input type="checkbox" data-val="${esc(o)}" ${dashState.badcaseMetrics.includes(o)?'checked':''}/><span class="ms-item-name">${esc(bcOptLabels[o] || o)}</span></label>`).join('')}
              </div>
            </div>
            <div style="background:var(--danger);color:#fff;font-size:13px;font-weight:700;padding:4px 14px;border-radius:var(--radius-sm);">
              Badcase：${badcaseCount} 条
            </div>
          </div>
          <div style="font-size:12px;color:var(--text-3);margin-top:8px;line-height:1.7;">
            <b>什么是 Badcase？</b> 在上方下拉框中勾选若干评测指标（默认全选 7 项）。一条评测记录只要在勾选的指标中<b>有任一项不通过</b>，就被标记为 Badcase。
            勾选的指标越多，判定标准越严格，Badcase 数量越多。
            <span style="color:var(--primary);font-weight:500;">此配置仅影响下方的「各意图 Badcase 分布」图表。</span>
          </div>
        </div>
      </div>

      <!-- 各意图 Badcase 分布 -->
      <div class="card">
        <div class="toolbar">
          <h3 style="margin:0;font-size:14px;">各意图 Badcase 分布 <span style="font-size:11px;color:var(--text-4);font-weight:normal;margin-left:8px;">横轴 = Agent 版本，纵轴 = 条数，悬浮查看详情</span></h3>
        </div>
        <div id="intentBcChart" style="height:380px;padding:12px;"></div>
      </div>
    `;

    // 事件
    bindDashMultiSelect('dashTypeWrap', 'dashTypeMenu', 'dashTypeTrigger', dashState, 'evalTypes', typeOpts, () => render($main));
    bindDashMultiSelect('bcWrap', 'bcMenu', 'bcTrigger', dashState, 'badcaseMetrics', bcOpts, () => render($main));

    // 趋势图
    const trendChart = echarts.init(document.getElementById('trendChart'));
    function drawTrend() {
      const mode = dashState.trendMode;
      const src = allRecords.filter(r => mode === 'all' || r.type === mode);
      const series = MockDB.metrics.map(m => ({
        name: m.name, type: 'line', smooth: true,
        data: agentVersions.map(v => {
          const vr = src.filter(r => r.agentVersion === v && r.scores && r.scores[m.key]);
          const p = vr.filter(r => r.scores[m.key].pass).length;
          return vr.length > 0 ? +((p / vr.length * 100).toFixed(1)) : null;
        })
      }));
      trendChart.setOption({
        tooltip: { trigger: 'axis', valueFormatter: v => v != null ? v + '%' : '—' },
        legend: { bottom: 0, textStyle: { color: '#4B5563' } },
        grid: { left: 50, right: 20, top: 30, bottom: 60 },
        color: ['#6366F1','#A78BFA','#3B82F6','#10B981','#F59E0B','#F472B6','#EF4444'],
        xAxis: { type: 'category', data: agentVersions, axisLabel: { color: '#6B7280' } },
        yAxis: { type: 'value', max: 100, axisLabel: { color: '#6B7280', formatter: '{value}%' }, splitLine: { lineStyle: { color: '#F3F4F6' } } },
        series
      }, true);
    }
    drawTrend();
    document.querySelectorAll('#trendTypeMode .seg').forEach(s => s.onclick = () => {
      document.querySelectorAll('#trendTypeMode .seg').forEach(x => x.classList.remove('active'));
      s.classList.add('active');
      dashState.trendMode = s.dataset.tm;
      drawTrend();
    });

    // 意图 Badcase 堆叠图
    const bcChart = echarts.init(document.getElementById('intentBcChart'));
    const bcSeries = intents.map(name => ({
      name, type: 'bar', stack: 'total',
      data: agentVersions.map(v => intentBcDist[name][v] || 0),
      emphasis: { focus: 'series' },
    }));
    bcChart.setOption({
      tooltip: {
        trigger: 'axis', axisPointer: { type: 'shadow' },
        formatter: params => {
          let total = 0;
          let rows = params.filter(p => p.value > 0).map(p => { total += p.value; return `${p.marker} ${p.seriesName}：<b>${p.value}</b> 条`; });
          return `<b>${params[0].axisValue}</b><br/>总 Badcase：<b>${total}</b> 条<br/>` + rows.join('<br/>');
        }
      },
      legend: { bottom: 0 },
      grid: { left: 50, right: 20, top: 20, bottom: 60 },
      color: ['#6366F1','#A78BFA','#3B82F6','#F59E0B','#10B981'],
      xAxis: { type: 'category', data: agentVersions, axisLabel: { color: '#6B7280' } },
      yAxis: { type: 'value', name: '条数', minInterval: 1, axisLabel: { color: '#6B7280' } },
      series: bcSeries
    }, true);

    window.addEventListener('resize', () => { trendChart.resize(); bcChart.resize(); });
  }

  function bindDashMultiSelect(wrapId, menuId, triggerId, stateObj, key, allOpts, cb) {
    const wrap = document.getElementById(wrapId);
    const menu = document.getElementById(menuId);
    const trigger = document.getElementById(triggerId);
    if (!wrap || !menu || !trigger) return;
    const textEl = trigger.querySelector('.ms-trigger-text');
    const closeMenu = () => { menu.style.display = 'none'; document.removeEventListener('click', onDoc); };
    const onDoc = (e) => { if (!wrap.contains(e.target)) closeMenu(); };
    trigger.onclick = (e) => {
      e.stopPropagation();
      document.querySelectorAll('.ms-filter-menu').forEach(m => { if (m !== menu) m.style.display = 'none'; });
      const open = menu.style.display === 'block';
      if (!open) { menu.style.display = 'block'; setTimeout(() => document.addEventListener('click', onDoc), 0); } else closeMenu();
    };
    menu.querySelectorAll('input[data-val]').forEach(inp => {
      inp.onchange = () => {
        const val = inp.dataset.val;
        if (val === '全选') {
          if (inp.checked) {
            stateObj[key] = ['全选'];
            menu.querySelectorAll('input[data-val]').forEach(x => x.checked = (x.dataset.val === '全选'));
          } else { stateObj[key] = []; }
        } else {
          const allCb = menu.querySelector('input[data-val="全选"]');
          if (allCb) allCb.checked = false;
          let arr = stateObj[key].filter(x => x !== '全选');
          if (inp.checked) { if (!arr.includes(val)) arr.push(val); } else arr = arr.filter(x => x !== val);
          if (arr.length === allOpts.length - 1) { arr = ['全选']; if (allCb) allCb.checked = true; menu.querySelectorAll('input[data-val]').forEach(x => x.checked = true); }
          stateObj[key] = arr;
        }
        cb();
      };
    });
  }

  return { render };
})();
