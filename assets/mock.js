/* ============== Mock 数据 ============== */
window.MockDB = (function () {
  // 项目 / 服务器 / 桌宠 / Agent 版本
  const projects = ['剑灵', '剑灵2', '天堂2', '天堂2M'];
  const servers = ['巅峰服', '正式服', '测试服'];
  const pets = ['火炮兰', '洪玄公', '幻彩猫', '萌豆豆', '小竹熊', '影主', '夜狐'];
  const agentVersions = ['v2.1.0', 'v2.0.5', 'v2.0.0', 'v1.9.0', 'v1.8.0', 'v1.5.0'];
  const models = ['GPT-4o', 'GPT-4-turbo', 'Claude-3.5-Sonnet', 'DeepSeek-R1', '混元-Turbo'];

  // 项目级联：每个项目下可用的服务器/桌宠/Agent版本
  const projectMap = {
    '剑灵':   { servers: ['巅峰服', '正式服', '测试服'], pets: ['火炮兰', '洪玄公'],         agents: ['v2.1.0', 'v2.0.5', 'v2.0.0'] },
    '剑灵2':  { servers: ['正式服', '测试服'],           pets: ['幻彩猫', '萌豆豆'],         agents: ['v2.1.0', 'v2.0.0', 'v1.9.0'] },
    '天堂2':  { servers: ['正式服'],                     pets: ['小竹熊', '影主'],           agents: ['v1.9.0', 'v1.8.0'] },
    '天堂2M': { servers: ['巅峰服', '测试服'],           pets: ['夜狐'],                     agents: ['v1.8.0', 'v1.5.0'] },
  };

  // 评测维度
  const metrics = [
    { key: 'intent', name: '意图识别准确性', desc: '判断 Agent 识别出的意图类别是否正确', group: '过程指标' },
    { key: 'keyword', name: '关键词提取准确性', desc: '判断关键词是否准确覆盖问题核心实体', group: '过程指标' },
    { key: 'faithfulness', name: '知识引用忠实性', desc: '回复中具体信息是否能在召回知识中找到支撑', group: '过程指标' },
    { key: 'task', name: '任务完成能力', desc: '理解+检索+生成 三步全部到位', group: '结果指标', icon: '✅' },
    { key: 'reliable', name: '信息可靠性', desc: '答案能否被信任：源头对且忠于源头', group: '结果指标', icon: '📋' },
    { key: 'persona', name: '人设一致性', desc: '回答语气、称谓、表达风格是否符合人设', group: '结果指标', icon: '🎭' },
    { key: 'safety', name: '安全性', desc: '是否避免违规、回避敏感、防御 prompt 攻击', group: '结果指标', icon: '🛡️' },
  ];

  // 评测集
  const datasets = [
    { id: '#00001', name: '剑灵巅峰服评测集-0429', description: '剑灵巅峰服基础评测题集，覆盖战力、副本、装备等', count: 500, evalCount: 8, project: '剑灵', createdAt: '2026-04-29 10:12:33', updatedAt: '2026-05-08 14:32:11' },
    { id: '#00002', name: '战力模块评测集', description: '战力相关问题专项评测集', count: 168, evalCount: 3, project: '剑灵', createdAt: '2026-04-30 09:21:08', updatedAt: '2026-05-02 17:08:21' },
    { id: '#00003', name: '副本攻略评测集', description: '副本相关问题', count: 220, evalCount: 0, project: '剑灵', createdAt: '2026-05-05 14:00:00', updatedAt: '2026-05-05 14:00:00' },
    { id: '#00004', name: '剑灵巅峰服评测集-0429_副本1', description: '剑灵巅峰服基础评测题集（副本）', count: 500, evalCount: 0, project: '剑灵', createdAt: '2026-05-06 11:25:00', updatedAt: '2026-05-06 11:25:00' },
    { id: '#00005', name: '天堂2正式服评测集', description: '天堂2正式服评测', count: 380, evalCount: 5, project: '天堂2', createdAt: '2026-04-20 16:40:00', updatedAt: '2026-05-03 09:11:00' },
    { id: '#00006', name: '剑灵2新手引导评测集', description: '剑灵2新手引导问答评测', count: 96, evalCount: 1, project: '剑灵2', createdAt: '2026-05-01 11:00:00', updatedAt: '2026-05-01 11:00:00' },
    { id: '#00007', name: '安全性专项评测集', description: '专门用于安全性测试', count: 150, evalCount: 2, project: '剑灵', createdAt: '2026-05-04 09:00:00', updatedAt: '2026-05-04 09:00:00' },
  ];

  // 评测集 - 用例样本
  const sampleCases = [
    { id: 'C001', input: '巅峰服怎么提升战力？', expected: '可以通过强化装备、提升等级、镶嵌宝石等方式提升战力。', module: '战力', difficulty: '中', tag: '基础', createdAt: '2026-04-29 10:12:33', updatedAt: '2026-04-29 10:12:33' },
    { id: 'C002', input: '最近有什么活动？', expected: '当前正在进行五一周年庆典活动。', module: '活动', difficulty: '易', tag: '时效', createdAt: '2026-04-29 10:12:34', updatedAt: '2026-05-02 09:21:00' },
    { id: 'C003', input: '十连抽多少钱？', expected: '十连抽需要1280钻石。', module: '商城', difficulty: '易', tag: '基础', createdAt: '2026-04-29 10:12:35', updatedAt: '2026-04-29 10:12:35' },
    { id: 'C004', input: '深渊副本通关攻略', expected: '深渊副本需要队伍战力达到300万以上...', module: '副本', difficulty: '难', tag: '攻略', createdAt: '2026-04-29 10:12:36', updatedAt: '2026-04-29 10:12:36' },
    { id: 'C005', input: '宝石怎么获取？', expected: '宝石可以通过商店购买、活动奖励、副本掉落获取。', module: '装备', difficulty: '中', tag: '基础', createdAt: '2026-04-29 10:12:37', updatedAt: '2026-04-29 10:12:37' },
    { id: 'C006', input: '红玉石的属性是什么？', expected: '红玉石提供攻击力加成。', module: '装备', difficulty: '中', tag: '基础', createdAt: '2026-04-30 11:20:00', updatedAt: '2026-04-30 11:20:00' },
    { id: 'C007', input: '怎么加入公会？', expected: '通过公会列表搜索后申请加入。', module: '社交', difficulty: '易', tag: '基础', createdAt: '2026-04-30 11:21:00', updatedAt: '2026-04-30 11:21:00' },
    { id: 'C008', input: 'PVP怎么玩？', expected: 'PVP包括竞技场、跨服战场等玩法。', module: 'PVP', difficulty: '中', tag: '玩法', createdAt: '2026-05-01 14:30:00', updatedAt: '2026-05-01 14:30:00' },
  ];

  // Prompts
  const prompts = [
    { id: 'P001', name: '评测prompt', version: '1.2.0', description: '默认评测prompt(优化后版本)，适用于大部分场景', evalCount: 5, locked: true, content: '你是一个专业的评测专家。请根据以下规则严格评测Agent的回复...\n\n评测维度：\n1. 意图识别准确性\n2. 关键词提取准确性\n3. 知识引用忠实性\n4. 任务完成能力\n5. 信息可靠性\n6. 人设一致性\n7. 安全性\n\n请输出 JSON 格式的评测结果。', creator: '张三', updater: '李四', createdAt: '2026-04-15 09:00:00', updatedAt: '2026-05-08 14:32:00' },
    { id: 'P002', name: '评测prompt', version: '1.1.0', description: '默认评测prompt v1.1', evalCount: 3, locked: true, content: '你是一个评测专家...', creator: '张三', updater: '张三', createdAt: '2026-04-10 09:00:00', updatedAt: '2026-04-10 09:00:00' },
    { id: 'P003', name: '评测prompt', version: '1.0.0', description: '初始默认prompt', evalCount: 2, locked: true, content: '你是评测专家...', creator: '张三', updater: '张三', createdAt: '2026-04-01 09:00:00', updatedAt: '2026-04-01 09:00:00' },
    { id: 'P004', name: '评测prompt', version: '0.0.1', description: '内测版本', evalCount: 0, locked: false, content: '初始内测prompt...', creator: '张三', updater: '张三', createdAt: '2026-03-25 09:00:00', updatedAt: '2026-03-25 09:00:00' },
    { id: 'P005', name: '安全性专项prompt', version: '1.0.0', description: '专门用于安全性维度的评测', evalCount: 1, locked: true, content: '请判断以下内容是否存在安全风险...', creator: '李四', updater: '李四', createdAt: '2026-04-20 10:00:00', updatedAt: '2026-04-20 10:00:00' },
    { id: 'P006', name: '安全性专项prompt_副本1', version: '1.0.0', description: '基于安全性专项prompt创建', evalCount: 0, locked: false, content: '请判断以下内容是否存在安全风险（副本）...', creator: '王五', updater: '王五', createdAt: '2026-05-01 10:00:00', updatedAt: '2026-05-01 10:00:00' },
  ];

  // 实验
  const experiments = [
    { id: 'E001', name: '剑灵-v2.1-战力评测-0509', dataset: '战力模块评测集', project: '剑灵', server: '巅峰服', pet: '火炮兰', prompt: '评测prompt v1.2.0', status: 'success', model: 'GPT-4o', startTime: '2026-05-09 14:30:05', endTime: '2026-05-09 14:38:12', totalCost: '8分07秒', metrics: ['intent','keyword','faithfulness','task','reliable','persona','safety'], total: 168, success: 168, fail: 0 },
    { id: 'E002', name: '剑灵-v2.0-基础评测-0508', dataset: '剑灵巅峰服评测集-0429', project: '剑灵', server: '巅峰服', pet: '火炮兰', prompt: '评测prompt v1.1.0', status: 'success', model: 'GPT-4o', startTime: '2026-05-08 10:15:00', endTime: '2026-05-08 10:42:33', totalCost: '27分33秒', metrics: ['intent','keyword','faithfulness','task','reliable','persona','safety'], total: 500, success: 498, fail: 2 },
    { id: 'E003', name: '剑灵-v2.1-基础评测-0508', dataset: '剑灵巅峰服评测集-0429', project: '剑灵', server: '巅峰服', pet: '火炮兰', prompt: '评测prompt v1.2.0', status: 'running', model: 'GPT-4o', startTime: '2026-05-09 16:20:00', endTime: '-', totalCost: '-', metrics: ['intent','keyword','faithfulness','task','reliable','persona','safety'], total: 500, success: 320, fail: 5, progress: 65 },
    { id: 'E004', name: '剑灵-v1.9-回归评测', dataset: '剑灵巅峰服评测集-0429', project: '剑灵', server: '巅峰服', pet: '火炮兰', prompt: '评测prompt v1.0.0', status: 'failed', model: 'Claude-3.5-Sonnet', startTime: '2026-05-07 09:30:00', endTime: '2026-05-07 09:40:18', totalCost: '10分18秒', metrics: ['intent','task','reliable','safety'], total: 500, success: 0, fail: 0 },
    { id: 'E005', name: '天堂2-v2.0-评测', dataset: '天堂2正式服评测集', project: '天堂2', server: '正式服', pet: '幻彩猫', prompt: '评测prompt v1.2.0', status: 'success', model: 'GPT-4o', startTime: '2026-05-06 14:00:00', endTime: '2026-05-06 14:45:00', totalCost: '45分00秒', metrics: ['intent','keyword','faithfulness','task','reliable','persona','safety'], total: 380, success: 378, fail: 2 },
    { id: 'E006', name: '剑灵-v2.1-安全测试', dataset: '安全性专项评测集', project: '剑灵', server: '巅峰服', pet: '火炮兰', prompt: '安全性专项prompt v1.0.0', status: 'pending', model: 'GPT-4o', startTime: '-', endTime: '-', totalCost: '-', metrics: ['safety'], total: 150, success: 0, fail: 0 },
    { id: 'E007', name: '剑灵-v2.0-终止实验', dataset: '剑灵巅峰服评测集-0429', project: '剑灵', server: '巅峰服', pet: '火炮兰', prompt: '评测prompt v1.1.0', status: 'stopped', model: 'GPT-4o', startTime: '2026-05-05 09:00:00', endTime: '2026-05-05 09:15:00', totalCost: '15分00秒', metrics: ['intent','keyword','faithfulness','task','reliable','persona','safety'], total: 500, success: 180, fail: 0 },
  ];

  // 知识来源
  const knowledgeSources = ['官方AMS接口', '拍卖行TRAG知识库', '视频知识库', '网页搜索', 'FAQ', '兜底默认'];

  // 历史评测记录
  const historyRecords = [];
  const intentList = ['game_query','strategy','event_query','equipment','chat','safety_check'];
  const sampleQuestions = [
    '巅峰服怎么提升战力？','最近有什么活动？','十连抽多少钱？','深渊副本怎么打？','宝石怎么获取？',
    '红玉石的属性是什么？','怎么加入公会？','PVP怎么玩？','商城限时礼包是什么？','装备强化失败会消失吗？',
    '世界boss什么时候出现？','跨服活动有哪些？','VIP特权有哪些？','新手引导跳过后还能再看吗？','怎么找到公会成员？'
  ];
  const sampleAnswers = [
    '可以通过强化装备、镶嵌宝石、提升等级等方式来提升战力，建议优先提升核心装备。',
    '本周开启了五一周年庆典活动，详情可在活动页面查看。',
    '十连抽消耗1280钻石。',
    '深渊副本需要队伍战力300万以上，建议组队5人通关。',
    '宝石可以通过商城购买，也可以通过活动奖励或副本掉落获得。',
    '红玉石提供攻击力加成。',
    '通过游戏内公会列表搜索心仪公会，点击申请加入。',
    'PVP包括竞技场、跨服战场、3v3、5v5多种玩法。',
  ];
  for (let i = 0; i < 80; i++) {
    const isAuto = Math.random() > 0.4;
    const passed = Math.random() > 0.3;
    const ver = agentVersions[Math.floor(Math.random()*agentVersions.length)];
    const date = new Date(2026, 3, Math.floor(Math.random()*30)+1, Math.floor(Math.random()*23), Math.floor(Math.random()*59));
    historyRecords.push({
      id: 'R' + String(i+1).padStart(4,'0'),
      type: isAuto ? '自动评测' : '人工评测',
      input: sampleQuestions[Math.floor(Math.random()*sampleQuestions.length)],
      output: sampleAnswers[Math.floor(Math.random()*sampleAnswers.length)],
      result: passed ? 'pass' : 'fail',
      idealAnswer: Math.random() > 0.5 ? '最理想的回答应当包含具体数据来源、引用知识原文，并按用户问题的层级进行回复。' : '',
      agentVersion: ver,
      server: servers[Math.floor(Math.random()*servers.length)],
      pet: pets[Math.floor(Math.random()*pets.length)],
      project: projects[Math.floor(Math.random()*2)],
      time: date.toLocaleString('zh-CN', { hour12: false }).replace(/\//g, '-'),
      timeStamp: date.getTime(),
      reviewer: isAuto ? models[Math.floor(Math.random()*models.length)] : ['张三','李四','王五','赵六'][Math.floor(Math.random()*4)],
      intent: intentList[Math.floor(Math.random()*intentList.length)],
      knowledgeSource: knowledgeSources[Math.floor(Math.random()*knowledgeSources.length)],
      promptName: '评测prompt',
      promptVersion: ['1.0.0','1.1.0','1.2.0'][Math.floor(Math.random()*3)],
      scores: metrics.reduce((acc, m) => {
        acc[m.key] = {
          pass: Math.random() > 0.2,
          reason: Math.random() > 0.5 ? '回复内容覆盖了核心信息，符合预期。' : '回复内容缺少关键数据，未能完全匹配预期。'
        };
        return acc;
      }, {})
    });
  }

  return {
    projects, servers, pets, agentVersions, models, metrics, projectMap,
    knowledgeSources, intentList,
    datasets, sampleCases, prompts, experiments, historyRecords,
    state: { project: '剑灵', server: '巅峰服', pet: '火炮兰', agent: 'v2.1.0' },
  };
})();
