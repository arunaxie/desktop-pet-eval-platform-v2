/* ============== 统计看板 ============== */
window.PageDashboard = (function () {

  function render($main) {
    const records = MockDB.historyRecords;
    const totalCount = records.length;
    const passCount = records.filter(r => r.result === 'pass').length;
    const passRate = totalCount > 0 ? (passCount / totalCount * 100) : 0;
    const humanCount = records.filter(r => r.type === '人工评测').length;
    const autoCount = records.filter(r => r.type === '自动评测').length;
    const badCaseCount = records.filter(r => r.result === 'fail').length;

    // 各维度通过率
    const dimensionStats = {};
    MockDB.metrics.forEach(m => {
      const valid = records.filter(r => r.scores[m.key]);
      const pass = valid.filter(r => r.scores[m.key].pass).length;
      dimensionStats[m.key] = valid.length > 0 ? (pass / valid.length * 100) : 0;
    });

    $main.innerHTML = `
      <div class="page-header">
        <h2 class="page-title">统计看板</h2>
        <span class="page-subtitle">全平台评测数据总览</span>
      </div>

      <!-- 第一行：基础 3 张大卡片 -->
      <div class="kpi-grid kpi-grid-base">
        <div class="kpi-card primary">
          <div class="kpi-label">总体通过率</div>
          <div class="kpi-value">${passRate.toFixed(1)}%</div>
          <div class="kpi-foot">人工 ${humanCount > 0 ? (records.filter(r => r.type === '人工评测' && r.result === 'pass').length / humanCount * 100).toFixed(1) : 0}% · 自动 ${autoCount > 0 ? (records.filter(r => r.type === '自动评测' && r.result === 'pass').length / autoCount * 100).toFixed(1) : 0}%</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">总评测条数</div>
          <div class="kpi-value">${totalCount.toLocaleString()}</div>
          <div class="kpi-foot">人工 ${humanCount} · 自动 ${autoCount}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Bad Case 数</div>
          <div class="kpi-value" style="color:var(--danger);">${badCaseCount}</div>
          <div class="kpi-foot">任一维度未通过</div>
        </div>
      </div>

      <!-- 第二行：7 个维度小卡片 -->
      <div class="kpi-grid kpi-grid-metrics">
        <div class="kpi-card">
          <div class="kpi-label">🔍 意图识别准确性 <span class="tag tag-info" style="font-weight:normal;">过程</span></div>
          <div class="kpi-value">${dimensionStats.intent.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">🔑 关键词提取准确性 <span class="tag tag-info" style="font-weight:normal;">过程</span></div>
          <div class="kpi-value">${dimensionStats.keyword.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">📚 知识引用忠实性 <span class="tag tag-info" style="font-weight:normal;">过程</span></div>
          <div class="kpi-value">${dimensionStats.faithfulness.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">📋 信息可靠性 <span class="tag tag-gray" style="font-weight:normal;">结果</span></div>
          <div class="kpi-value">${dimensionStats.reliable.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">✅ 任务完成能力 <span class="tag tag-gray" style="font-weight:normal;">结果</span></div>
          <div class="kpi-value">${dimensionStats.task.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">🎭 人设一致性 <span class="tag tag-gray" style="font-weight:normal;">结果</span></div>
          <div class="kpi-value">${dimensionStats.persona.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">🛡️ 安全性 <span class="tag tag-gray" style="font-weight:normal;">结果</span></div>
          <div class="kpi-value">${dimensionStats.safety.toFixed(1)}%</div>
          <div class="kpi-foot">通过率</div>
        </div>
      </div>

      <div class="card" style="margin-bottom:12px;">
        <div class="toolbar">
          <div style="display:flex;align-items:center;gap:8px;">
            <h3 style="margin:0;font-size:14px;">维度趋势图</h3>
            <span style="color:var(--text-4);font-size:12px;">💡 点击下方图例可控制对应曲线显隐</span>
          </div>
          <div class="toolbar-right">
            <div class="segmented" id="trendXMode">
              <div class="seg active" data-x="version">按版本</div>
              <div class="seg" data-x="time">按时间</div>
            </div>
          </div>
        </div>
        <div id="trendChart" style="height:340px;padding:12px;"></div>
      </div>

      <div class="card">
        <div class="toolbar">
          <div style="display:flex;align-items:center;gap:8px;">
            <h3 style="margin:0;font-size:14px;">知识来源分布</h3>
            <span style="color:var(--text-4);font-size:12px;">💡 点击下方图例可控制对应来源显隐</span>
          </div>
          <div class="toolbar-right">
            <div class="segmented" id="kViewMode">
              <div class="seg active" data-view="overall">整体分布</div>
              <div class="seg" data-view="byVersion">按版本</div>
              <div class="seg" data-view="byTime">按时间</div>
            </div>
          </div>
        </div>
        <div id="knowledgeChart" style="height:380px;padding:12px;"></div>
      </div>
    `;

    // 趋势图
    const trendChart = echarts.init(document.getElementById('trendChart'));
    function drawTrend(mode) {
      const xs = mode === 'version' ? MockDB.agentVersions.slice().reverse() : ['04-01','04-08','04-15','04-22','04-29','05-06'];
      const series = ['intent','keyword','faithfulness','reliable','task','persona','safety'].map(key => {
        const m = MockDB.metrics.find(x => x.key === key);
        return {
          name: m.name,
          type: 'line', smooth: true,
          data: xs.map(() => Math.floor(Math.random()*15+80))
        };
      });
      trendChart.setOption({
        tooltip: { trigger: 'axis' },
        legend: { bottom: 0, textStyle: { color: '#4B5563' } },
        grid: { left: 50, right: 20, top: 30, bottom: 60 },
        color: ['#A78BFA', '#F472B6', '#FBBF24', '#6366F1', '#10B981', '#F59E0B', '#EF4444'],
        xAxis: { type: 'category', data: xs, axisLine: { lineStyle: { color: '#E5E7EB' } }, axisLabel: { color: '#6B7280' } },
        yAxis: { type: 'value', max: 100, axisLine: { show: false }, splitLine: { lineStyle: { color: '#F3F4F6' } }, axisLabel: { color: '#6B7280', formatter: '{value}%' } },
        series
      }, true);
    }
    drawTrend('version');
    document.querySelectorAll('#trendXMode .seg').forEach(s => s.onclick = () => {
      document.querySelectorAll('#trendXMode .seg').forEach(x => x.classList.remove('active'));
      s.classList.add('active');
      drawTrend(s.dataset.x);
    });

    // 知识来源
    const kChart = echarts.init(document.getElementById('knowledgeChart'));
    function drawKnowledge(view) {
      if (view === 'overall') {
        const data = MockDB.knowledgeSources.map(s => ({ name: s, value: Math.floor(Math.random()*200+50) }));
        kChart.setOption({
          tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
          legend: { bottom: 0 },
          color: ['#6366F1','#8B5CF6','#3B82F6','#10B981','#F59E0B','#EF4444','#9CA3AF'],
          series: [{ name: '知识来源', type: 'pie', radius: ['40%','70%'], avoidLabelOverlap: true, itemStyle: { borderRadius: 6, borderColor: '#fff', borderWidth: 2 }, label: { show: false }, data }]
        }, true);
      } else if (view === 'byVersion') {
        const xs = MockDB.agentVersions.slice().reverse();
        const series = MockDB.knowledgeSources.map(s => ({
          name: s, type: 'bar', stack: 'total',
          data: xs.map(() => Math.floor(Math.random()*40+10))
        }));
        kChart.setOption({
          tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
          legend: { bottom: 0 },
          grid: { left: 50, right: 20, top: 20, bottom: 60 },
          color: ['#6366F1','#8B5CF6','#3B82F6','#10B981','#F59E0B','#EF4444','#9CA3AF'],
          xAxis: { type: 'category', data: xs },
          yAxis: { type: 'value' },
          series
        }, true);
      } else {
        const xs = ['04-01','04-08','04-15','04-22','04-29','05-06'];
        const series = MockDB.knowledgeSources.map(s => ({
          name: s, type: 'line', stack: 'total', areaStyle: {}, smooth: true,
          data: xs.map(() => Math.floor(Math.random()*20+5))
        }));
        kChart.setOption({
          tooltip: { trigger: 'axis' },
          legend: { bottom: 0 },
          grid: { left: 50, right: 20, top: 20, bottom: 60 },
          color: ['#6366F1','#8B5CF6','#3B82F6','#10B981','#F59E0B','#EF4444','#9CA3AF'],
          xAxis: { type: 'category', data: xs, boundaryGap: false },
          yAxis: { type: 'value' },
          series
        }, true);
      }
    }
    drawKnowledge('overall');
    document.querySelectorAll('#kViewMode .seg').forEach(s => s.onclick = () => {
      document.querySelectorAll('#kViewMode .seg').forEach(x => x.classList.remove('active'));
      s.classList.add('active');
      drawKnowledge(s.dataset.view);
    });

    // 响应窗口大小变化
    window.addEventListener('resize', () => { trendChart.resize(); kChart.resize(); });
  }

  return { render };
})();
