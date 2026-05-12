/* ============== 人工评测 ============== */
window.PageHuman = (function () {
  const INTENT_OPTIONS = ['闲聊', '浏览活动公告', '活动详情', '拍卖行查询', '游戏通用查询'];
  let splitRatio = 0.66;

  let session = {
    mode: 'single',
    showMid: true,
    locked: false,
    messages: [],
    midResults: null,
    scores: {},
    idealAnswer: '',
    intent: '',
  };

  function render($main) {
    $main.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;overflow:hidden;">
        <div class="page-header" style="margin-bottom:12px;flex-shrink:0;">
          <h2 class="page-title">人工评测</h2>
          <span class="page-subtitle">与桌宠对话，对各维度进行人工打分</span>
        </div>

        <div style="flex-shrink:0;display:flex;align-items:center;gap:16px;padding:10px 16px;background:#fff;border:1px solid var(--border);border-radius:var(--radius);margin-bottom:12px;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:12px;color:var(--text-3);">Agent 版本</span>
            <select class="input" id="hAgent" style="height:30px;">
              ${MockDB.agentVersions.map(v => `<option value="${v}" ${MockDB.state.agent===v?'selected':''}>${v}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:12px;color:var(--text-3);">对话模式</span>
            <div class="segmented" id="hMode">
              <div class="seg ${session.mode==='single'?'active':''}" data-mode="single">单轮对话</div>
              <div class="seg ${session.mode==='multi'?'active':''}" data-mode="multi">多轮对话</div>
            </div>
          </div>
          <div style="display:flex;align-items:center;gap:6px;margin-left:auto;">
            <span style="font-size:12px;color:var(--text-3);">显示中间结果</span>
            <div class="switch ${session.showMid?'on':''}" id="hSwitch"><div class="switch-track"></div></div>
          </div>
        </div>

        <div class="three-col" id="humanLayout" style="--left:${(splitRatio*100).toFixed(1)}%;flex:1;min-height:0;">
          <div class="col-chat">
            <div class="chat-area" id="chatArea"></div>
            <div class="chat-input-area">
              <textarea class="textarea" id="chatInput" placeholder="请输入对话内容..." ${session.locked?'disabled':''}></textarea>
              <button class="btn btn-primary" id="btnSend" style="align-self:flex-end;">发送</button>
            </div>
          </div>
          <div class="col-splitter" id="humanSplitter" title="拖动调整宽度"></div>
          <div class="col-score">
            <div class="score-area" id="scoreArea"></div>
            <div class="score-foot">
              <button class="btn btn-primary" id="btnSubmit" disabled>提交评价并新建对话</button>
              <button class="btn-text" id="btnAbandon" style="font-size:12px;color:var(--text-4);">放弃并新建对话</button>
            </div>
          </div>
        </div>
      </div>
    `;

    renderChat();
    renderScore();

    document.getElementById('hAgent').onchange = e => MockDB.state.agent = e.target.value;
    $main.querySelectorAll('#hMode .seg').forEach(s => s.onclick = () => {
      if (session.messages.length > 0) {
        UI.confirm({ title: '提示', content: '切换后将清空当前对话，是否继续？', onOk: () => { session.mode = s.dataset.mode; resetSession(); render($main); } });
      } else {
        session.mode = s.dataset.mode;
        $main.querySelectorAll('#hMode .seg').forEach(x => x.classList.remove('active'));
        s.classList.add('active');
      }
    });
    document.getElementById('hSwitch').onclick = () => { session.showMid = !session.showMid; render($main); };

    document.getElementById('btnSend').onclick = sendMsg;
    document.getElementById('chatInput').onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sendMsg(); };
    document.getElementById('btnSubmit').onclick = submit;
    document.getElementById('btnAbandon').onclick = abandon;

    bindResize();
  }

  function renderChat() {
    const $chat = document.getElementById('chatArea');
    if (!$chat) return;
    if (session.messages.length === 0) {
      $chat.innerHTML = `<div class="chat-empty">💬 开始对话，在下方输入框内输入内容开始评测</div>`;
      return;
    }
    $chat.innerHTML = `
      ${session.showMid && session.midResults ? `
        <div class="sub-card" style="margin-bottom:10px;">
          <div class="sub-card-title" style="background:var(--primary-light);">🔍 中间结果</div>
          <div class="sub-card-body">
            <div style="font-size:12px;color:var(--text-3);line-height:1.8;">
              <div><strong>意图识别：</strong>${session.midResults.intent}</div>
              <div><strong>关键词：</strong>${session.midResults.keywords}</div>
              <div><strong>时效性：</strong>${session.midResults.timeliness ? '是' : '否'}</div>
              <div><strong>知识来源：</strong>${session.midResults.source}</div>
              <div><strong>检索结果：</strong>${session.midResults.knowledge}</div>
            </div>
          </div>
        </div>
      ` : ''}
      ${session.messages.map(m => `
        <div class="chat-item ${m.role}">
          <div class="chat-bubble">${m.text}${m.role==='bot' && m.cost ? `<div class="chat-meta">耗时 ${m.cost}s</div>` : ''}</div>
        </div>
      `).join('')}
    `;
    $chat.scrollTop = $chat.scrollHeight;
  }

  function renderScore() {
    const $score = document.getElementById('scoreArea');
    if (!$score) return;
    const canScore = session.messages.some(m => m.role === 'bot');
    const orderedMetrics = [
      ...MockDB.metrics.filter(m => m.group === '过程指标'),
      ...MockDB.metrics.filter(m => m.group === '结果指标'),
    ];

    $score.innerHTML = `
      ${orderedMetrics.map(m => `
        <div class="sub-card">
          <div class="sub-card-body">
            <div style="font-weight:600;font-size:13px;">${m.icon||''} ${m.name}
              <span class="tag ${m.group==='过程指标'?'tag-info':'tag-gray'}" style="margin-left:6px;font-weight:normal;">${m.group}</span>
            </div>
            <div style="font-size:11px;color:var(--text-4);margin-top:2px;line-height:1.5;">${m.desc}</div>
            <div class="score-toggle">
              <span class="pill pass ${session.scores[m.key]==='pass'?'active':''}" data-mk="${m.key}" data-mv="pass">✓ 通过</span>
              <span class="pill fail ${session.scores[m.key]==='fail'?'active':''}" data-mk="${m.key}" data-mv="fail">✗ 不通过</span>
            </div>
          </div>
        </div>
      `).join('')}

      <div class="sub-card">
        <div class="sub-card-title">🎯 意图选择</div>
        <div class="sub-card-body">
          <p style="font-size:11px;color:var(--text-4);margin:0 0 6px;">请选择本轮对话的实际意图（必选）</p>
          <select class="input" id="intentSelect" style="width:100%;">
            <option value="" ${session.intent===''?'selected':''}>请选择意图...</option>
            ${INTENT_OPTIONS.map(it => `<option value="${it}" ${session.intent===it?'selected':''}>${it}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">💡 理想回答 / 回答建议</div>
        <div class="sub-card-body">
          <p style="font-size:11px;color:var(--text-4);margin:0 0 6px;">该项可选填</p>
          <textarea class="textarea" id="idealAns" maxlength="1000" placeholder="点击输入理想回答……">${session.idealAnswer}</textarea>
        </div>
      </div>
    `;

    $score.querySelectorAll('.pill').forEach(p => p.onclick = () => {
      if (!canScore) return UI.toast('请先发送消息得到 Agent 回复', 'error');
      session.scores[p.dataset.mk] = p.dataset.mv;
      renderScore();
      checkSubmit();
    });
    $score.querySelector('#intentSelect').onchange = e => { session.intent = e.target.value; checkSubmit(); };
    $score.querySelector('#idealAns').oninput = e => session.idealAnswer = e.target.value;
    checkSubmit();
  }

  function checkSubmit() {
    const $btn = document.getElementById('btnSubmit');
    if (!$btn) return;
    const canScore = session.messages.some(m => m.role === 'bot');
    const allScored = MockDB.metrics.every(m => session.scores[m.key]);
    const hasIntent = !!session.intent;
    $btn.disabled = !(canScore && allScored && hasIntent);
    $btn.title = !hasIntent ? '请先选择意图' : (!allScored ? '请完成所有必评分项（共 7 个维度）' : '');
  }

  function sendMsg() {
    const $input = document.getElementById('chatInput');
    const text = $input.value.trim();
    if (!text) return UI.toast('请输入内容', 'error');
    session.messages.push({ role: 'user', text, time: Date.now() });
    $input.value = '';
    renderChat();
    document.getElementById('btnSend').disabled = true;

    setTimeout(() => {
      const replies = [
        '可以通过强化装备、镶嵌宝石、提升等级等方式来提升战力。建议优先提升核心装备。',
        '当前正在进行五一周年庆典活动，详情可在活动页面查看。',
        '十连抽消耗 1280 钻石。',
        '深渊副本需要队伍战力 300 万以上，建议组队 5 人通关。',
        '宝石可以通过商城购买、活动奖励或副本掉落获得。'
      ];
      session.messages.push({ role: 'bot', text: replies[Math.floor(Math.random()*replies.length)], time: Date.now(), cost: (Math.random()*2+0.5).toFixed(1) });
      session.midResults = {
        intent: 'game_query',
        keywords: ['战力','提升'],
        timeliness: false,
        source: '官方AMS接口',
        knowledge: '玩家可以通过装备强化、宝石镶嵌、等级提升等方式提升战力...'
      };
      if (session.mode === 'single') session.locked = true;
      document.getElementById('btnSend').disabled = false;
      renderChat();
      renderScore();
    }, 600);
  }

  function submit() {
    const finalResult = MockDB.metrics.every(m => session.scores[m.key] === 'pass') ? 'pass' : 'fail';
    const userMsg = session.messages.find(m => m.role === 'user');
    const botMsg = session.messages.find(m => m.role === 'bot');
    const now = new Date();
    MockDB.historyRecords.unshift({
      id: 'R' + String(MockDB.historyRecords.length+1).padStart(4,'0'),
      type: '人工评测',
      input: userMsg?.text || '',
      output: botMsg?.text || '',
      result: finalResult,
      idealAnswer: session.idealAnswer,
      agentVersion: MockDB.state.agent,
      server: MockDB.state.server,
      pet: MockDB.state.pet,
      project: MockDB.state.project,
      time: now.toLocaleString('zh-CN',{hour12:false}).replace(/\//g,'-'),
      timeStamp: now.getTime(),
      reviewer: '张三',
      intent: session.intent || '-',
      knowledgeSource: session.midResults?.source || '-',
      promptName: '评测prompt',
      promptVersion: '1.2.0',
      scores: MockDB.metrics.reduce((acc, m) => {
        acc[m.key] = { pass: session.scores[m.key] === 'pass', reason: '人工评分' };
        return acc;
      }, {})
    });
    UI.toast('评价已提交', 'success');
    resetSession();
    render(document.getElementById('main'));
  }

  function abandon() {
    UI.confirm({ title: '放弃确认', content: '放弃后本次对话将不计入评分，是否继续？',
      onOk: () => {
        if (session.messages.length > 0) {
          const userMsg = session.messages.find(m => m.role === 'user');
          const botMsg = session.messages.find(m => m.role === 'bot');
          const now = new Date();
          MockDB.historyRecords.unshift({
            id: 'R' + String(MockDB.historyRecords.length+1).padStart(4,'0'),
            type: '人工评测',
            input: userMsg?.text || '',
            output: botMsg?.text || '',
            result: 'unrated',
            idealAnswer: '',
            agentVersion: MockDB.state.agent,
            server: MockDB.state.server,
            pet: MockDB.state.pet,
            project: MockDB.state.project,
            time: now.toLocaleString('zh-CN',{hour12:false}).replace(/\//g,'-'),
            timeStamp: now.getTime(),
            reviewer: '张三',
            intent: '-',
            knowledgeSource: '-',
            promptName: '',
            promptVersion: '',
            scores: {}
          });
        }
        UI.toast('已放弃当前对话');
        resetSession();
        render(document.getElementById('main'));
      }
    });
  }

  function resetSession() {
    session = { mode: session.mode, showMid: session.showMid, locked: false, messages: [], midResults: null, scores: {}, idealAnswer: '', intent: '' };
  }

  function bindResize() {
    const layout = document.getElementById('humanLayout');
    const splitter = document.getElementById('humanSplitter');
    if (!layout || !splitter) return;
    splitter.onmousedown = (e) => {
      e.preventDefault();
      const rect = layout.getBoundingClientRect();
      const onMove = (ev) => {
        const x = ev.clientX - rect.left;
        let ratio = x / rect.width;
        ratio = Math.max(0.42, Math.min(0.78, ratio));
        splitRatio = ratio;
        layout.style.setProperty('--left', `${(ratio*100).toFixed(1)}%`);
      };
      const onUp = () => {
        document.removeEventListener('mousemove', onMove);
        document.removeEventListener('mouseup', onUp);
      };
      document.addEventListener('mousemove', onMove);
      document.addEventListener('mouseup', onUp);
    };
  }

  return { render };
})();