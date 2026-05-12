/* ============== 应用入口与路由 ============== */
(function () {
  const $main = document.getElementById('main');

  const routes = {
    dataset: PageDataset.render,
    prompt: PagePrompt.render,
    auto: PageAuto.render,
    human: PageHuman.render,
    history: PageHistory.render,
    dashboard: PageDashboard.render,
  };

  let currentRoute = 'dataset';
  function go(route) {
    currentRoute = route;
    document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.route === route));
    routes[route]($main);
  }

  // 侧边栏导航
  document.querySelectorAll('.nav-item').forEach(n => {
    n.onclick = () => go(n.dataset.route);
  });

  // 顶部下拉菜单
  function bindDropdown(rootSelector, list, currentKey, onChange) {
    const root = document.querySelector(rootSelector);
    if (!root) return;
    const menu = root.querySelector('.dropdown-menu');
    if (menu) {
      menu.innerHTML = list.map(item =>
        `<div class="dropdown-item ${MockDB.state[currentKey]===item?'active':''}" data-val="${item}">${item}</div>`
      ).join('');
      menu.querySelectorAll('.dropdown-item').forEach(it => {
        it.onclick = (e) => {
          e.stopPropagation();
          MockDB.state[currentKey] = it.dataset.val;
          onChange?.(it.dataset.val);
          menu.classList.remove('open');
          renderTopBar();
          go(currentRoute);
        };
      });
    }
    root.onclick = (e) => {
      e.stopPropagation();
      document.querySelectorAll('.dropdown-menu.open').forEach(m => { if (m !== menu) m.classList.remove('open'); });
      menu?.classList.toggle('open');
    };
  }

  function getProjectScopedOptions() {
    const cfg = MockDB.projectMap[MockDB.state.project];
    if (!cfg) return { servers: MockDB.servers, pets: MockDB.pets, agents: MockDB.agentVersions };
    return cfg;
  }

  function renderTopBar() {
    const scope = getProjectScopedOptions();
    // 自动修正：如果当前选中值在新项目下不存在，回退到第一个
    if (!scope.servers.includes(MockDB.state.server)) MockDB.state.server = scope.servers[0];
    if (!scope.pets.includes(MockDB.state.pet))     MockDB.state.pet = scope.pets[0];
    if (!scope.agents.includes(MockDB.state.agent)) MockDB.state.agent = scope.agents[0];

    document.getElementById('currentProject').textContent = MockDB.state.project;
    document.getElementById('currentServer').textContent = MockDB.state.server;
    document.getElementById('currentPet').textContent = MockDB.state.pet;
    document.getElementById('currentAgent').textContent = MockDB.state.agent;

    bindDropdown('[data-dropdown="project"]', MockDB.projects, 'project', (v) => UI.toast(`已切换到项目「${v}」`, 'success'));
    bindDropdown('[data-dropdown="server"]', scope.servers, 'server');
    bindDropdown('[data-dropdown="pet"]', scope.pets, 'pet');
    bindDropdown('[data-dropdown="agent"]', scope.agents, 'agent');
  }

  // 点击空白关闭下拉
  document.addEventListener('click', () => {
    document.querySelectorAll('.dropdown-menu.open').forEach(m => m.classList.remove('open'));
  });

  renderTopBar();
  go('dataset');
})();
