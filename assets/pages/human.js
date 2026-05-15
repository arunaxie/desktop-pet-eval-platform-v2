/* ============== 人工评测 ============== */
window.PageHuman = (function () {
  const INTENT_OPTIONS = ['闲聊', '浏览活动公告', '活动详情', '拍卖行查询', '游戏通用查询'];
  // H2: 人工评测只评 5 个独立指标（去掉任务完成能力、信息可靠性）
  const HUMAN_METRIC_KEYS = ['intent', 'keyword', 'faithfulness', 'persona', 'safety'];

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

  function getProjectCfg() {
    return MockDB.projectMap[MockDB.state.project] || { servers: MockDB.servers, pets: MockDB.pets, agents: MockDB.agentVersions };
  }

  function render($main) {
    const pcfg = getProjectCfg();

    $main.innerHTML = `
      <div style="display:flex;flex-direction:column;height:100%;overflow:hidden;">
        <div class="page-header" style="margin-bottom:12px;flex-shrink:0;">
          <h2 class="page-title">人工评测</h2>
          <span class="page-subtitle">与桌宠对话，对各维度进行人工打分</span>
        </div>

        <div style="flex-shrink:0;display:flex;align-items:center;gap:16px;padding:10px 16px;background:#fff;border:1px solid var(--border);border-radius:var(--radius);margin-bottom:12px;flex-wrap:wrap;">
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:12px;color:var(--text-3);">服务器</span>
            <select class="input" id="hServer" style="height:30px;">
              ${pcfg.servers.map(s => `<option value="${s}" ${MockDB.state.server===s?'selected':''}>${s}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:12px;color:var(--text-3);">桌宠</span>
            <select class="input" id="hPet" style="height:30px;">
              ${pcfg.pets.map(p => `<option value="${p}" ${MockDB.state.pet===p?'selected':''}>${p}</option>`).join('')}
            </select>
          </div>
          <div style="display:flex;align-items:center;gap:6px;">
            <span style="font-size:12px;color:var(--text-3);">Agent 版本</span>
            <select class="input" id="hAgent" style="height:30px;">
              ${pcfg.agents.map(v => `<option value="${v}" ${MockDB.state.agent===v?'selected':''}>${v}</option>`).join('')}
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

    // H1: 服务器/桌宠/Agent版本
    document.getElementById('hServer').onchange = e => MockDB.state.server = e.target.value;
    document.getElementById('hPet').onchange = e => MockDB.state.pet = e.target.value;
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

  // H2+H3: 评分区（5 个独立指标、无 icon/tag、默认通过、点卡片切换）
  function renderScore() {
    const $score = document.getElementById('scoreArea');
    if (!$score) return;
    const canScore = session.messages.some(m => m.role === 'bot');
    const humanMetrics = MockDB.metrics.filter(m => HUMAN_METRIC_KEYS.includes(m.key));

    $score.innerHTML = `
      ${humanMetrics.map(m => {
        const val = session.scores[m.key]; // 'pass' | 'fail' | undefined
        const isPass = val !== 'fail';
        return `
          <div class="human-score-card ${canScore ? (isPass ? 'card-pass' : 'card-fail') : ''}" data-mk="${m.key}" style="cursor:${canScore?'pointer':'default'};">
            <div class="human-score-head">
              <span class="human-score-name">${m.name}</span>
              <div class="score-toggle" style="margin:0;">
                <span class="pill pass ${canScore && isPass ? 'active' : ''}" data-mk="${m.key}" data-mv="pass">通过</span>
                <span class="pill fail ${canScore && !isPass ? 'active' : ''}" data-mk="${m.key}" data-mv="fail">不通过</span>
              </div>
            </div>
            <div class="human-score-desc">${m.desc}</div>
          </div>
        `;
      }).join('')}

      <div class="sub-card">
        <div class="sub-card-title">意图选择</div>
        <div class="sub-card-body">
          <p style="font-size:11px;color:var(--text-4);margin:0 0 6px;">请选择本轮对话的实际意图（必选）</p>
          <select class="input" id="intentSelect" style="width:100%;">
            <option value="" ${session.intent===''?'selected':''}>请选择意图...</option>
            ${INTENT_OPTIONS.map(it => `<option value="${it}" ${session.intent===it?'selected':''}>${it}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="sub-card">
        <div class="sub-card-title">理想回答 / 回答建议</div>
        <div class="sub-card-body">
          <p style="font-size:11px;color:var(--text-4);margin:0 0 6px;">该项可选填</p>
          <textarea class="textarea" id="idealAns" maxlength="1000" placeholder="点击输入理想回答……">${session.idealAnswer}</textarea>
        </div>
      </div>
    `;

    // H3: 点击卡片任意位置切换；点击按钮精准设置
    $score.querySelectorAll('.human-score-card[data-mk]').forEach(card => {
      card.onclick = (e) => {
        if (!canScore) return UI.toast('请先发送消息得到 Agent 回复', 'error');
        // 如果点的是按钮本身，让按钮的事件处理
        if (e.target.closest('.pill')) return;
        const mk = card.dataset.mk;
        session.scores[mk] = (session.scores[mk] === 'fail') ? 'pass' : 'fail';
        renderScore();
        checkSubmit();
      };
    });
    $score.querySelectorAll('.pill').forEach(p => {
      p.onclick = (e) => {
        e.stopPropagation();
        if (!canScore) return UI.toast('请先发送消息得到 Agent 回复', 'error');
        session.scores[p.dataset.mk] = p.dataset.mv;
        renderScore();
        checkSubmit();
      };
    });

    $score.querySelector('#intentSelect').onchange = e => { session.intent = e.target.value; checkSubmit(); };
    $score.querySelector('#idealAns').oninput = e => session.idealAnswer = e.target.value;
    checkSubmit();
  }

  function checkSubmit() {
    const $btn = document.getElementById('btnSubmit');
    if (!$btn) return;
    const canScore = session.messages.some(m => m.role === 'bot');
    // 只检查 5 个独立指标是否都已评分（实际上默认都是 pass，总是满足的）
    const allScored = HUMAN_METRIC_KEYS.every(k => session.scores[k]);
    const hasIntent = !!session.intent;
    $btn.disabled = !(canScore && allScored && hasIntent);
    $btn.title = !canScore ? '请先发送消息' : (!hasIntent ? '请先选择意图' : '');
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
      // H3: 发送后所有指标默认为通过
      HUMAN_METRIC_KEYS.forEach(k => { session.scores[k] = 'pass'; });
      if (session.mode === 'single') session.locked = true;
      document.getElementById('btnSend').disabled = false;
      renderChat();
      renderScore();
    }, 600);
  }

  function submit() {
    const finalResult = HUMAN_METRIC_KEYS.every(k => session.scores[k] === 'pass') ? 'pass' : 'fail';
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
      promptName: '',
      promptVersion: '',
      scores: HUMAN_METRIC_KEYS.reduce((acc, k) => {
        acc[k] = { pass: session.scores[k] === 'pass', reason: '人工评分' };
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