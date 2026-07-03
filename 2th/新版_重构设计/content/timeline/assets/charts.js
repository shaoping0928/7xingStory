(function() {
  var style = getComputedStyle(document.documentElement);
  var accent = style.getPropertyValue('--accent').trim();
  var accent2 = style.getPropertyValue('--accent2').trim();
  var ink = style.getPropertyValue('--ink').trim();
  var muted = style.getPropertyValue('--muted').trim();
  var rule = style.getPropertyValue('--rule').trim();
  var bg2 = style.getPropertyValue('--bg2').trim();

  // --- 人物关系图 (ECharts Graph) ---
  var chart = echarts.init(document.getElementById('chart-relation'), null, { renderer: 'svg' });

  var categories = [
    { name: '父辈', itemStyle: { color: accent } },
    { name: '子辈·承业血脉', itemStyle: { color: '#7a9e7a' } },
    { name: '子辈·承渊血脉', itemStyle: { color: '#8a7a6a' } },
    { name: '子辈·婉卿血脉', itemStyle: { color: '#9a6a7a' } },
    { name: '外姓·盟', itemStyle: { color: '#5a7a9a' } },
    { name: '外姓·敌', itemStyle: { color: accent2 } },
    { name: '仆人', itemStyle: { color: muted } }
  ];

  var nodes = [
    // 父辈
    { name: '陆承业', category: 0, symbolSize: 38, label: { show: true, color: accent2, fontWeight: 'bold' }, itemStyle: { borderColor: accent2, borderWidth: 2 } },
    { name: '陆承运', category: 0, symbolSize: 42, label: { show: true, color: accent, fontWeight: 'bold' }, itemStyle: { borderColor: accent, borderWidth: 2 } },
    { name: '顾婉娘', category: 0, symbolSize: 28, label: { show: true }, itemStyle: { opacity: 0.7 } },
    { name: '顾婉卿', category: 0, symbolSize: 34, label: { show: true, color: '#c04040', fontWeight: 'bold' }, itemStyle: { borderColor: '#943030', borderWidth: 2 } },
    { name: '沈氏', category: 0, symbolSize: 24, label: { show: true }, itemStyle: { opacity: 0.5 } },

    // 子辈·承业血脉
    { name: '陆渊宁', category: 1, symbolSize: 26, label: { show: true } },
    { name: '陆渊临', category: 1, symbolSize: 26, label: { show: true } },

    // 子辈·承渊血脉
    { name: '陆渊亭', category: 2, symbolSize: 28, label: { show: true } },
    { name: '陆渊安', category: 2, symbolSize: 18, label: { show: true, fontSize: 11 } },

    // 子辈·婉卿血脉
    { name: '陆渊锦', category: 3, symbolSize: 32, label: { show: true, color: '#c08090', fontWeight: 'bold' }, itemStyle: { borderColor: '#943030', borderWidth: 1.5 } },
    { name: '陆渊泽', category: 3, symbolSize: 22, label: { show: true } },

    // 外姓·盟
    { name: '赵廷芳', category: 4, symbolSize: 22, label: { show: true } },
    { name: '林素芬', category: 4, symbolSize: 20, label: { show: true } },
    { name: '林景川', category: 4, symbolSize: 18, label: { show: true, fontSize: 11 } },
    { name: '赵廷玉', category: 4, symbolSize: 18, label: { show: true, fontSize: 11 } },
    { name: '宋泊川', category: 4, symbolSize: 20, label: { show: true } },

    // 外姓·敌
    { name: '陈守正', category: 5, symbolSize: 34, label: { show: true, color: accent2, fontWeight: 'bold' }, itemStyle: { borderColor: accent2, borderWidth: 2 } },

    // 仆人
    { name: '陈福', category: 6, symbolSize: 22, label: { show: true }, itemStyle: { opacity: 0.6 } },
    { name: '秋棠', category: 6, symbolSize: 16, label: { show: true, fontSize: 10 } },
    { name: '秋荷', category: 6, symbolSize: 16, label: { show: true, fontSize: 10 } },
    { name: '苏念慈', category: 6, symbolSize: 16, label: { show: true, fontSize: 10 } }
  ];

  var links = [
    // 夫妻
    { source: '陆承业', target: '顾婉娘', lineStyle: { color: '#7a9e7a', type: 'solid', width: 2 } },
    { source: '陆承运', target: '沈氏', lineStyle: { color: '#8a7a6a', type: 'dashed', width: 1.5 } },
    { source: '陆承运', target: '顾婉卿', lineStyle: { color: '#943030', type: 'solid', width: 2.5 } },
    { source: '陆渊亭', target: '林素芬', lineStyle: { color: '#5a7a9a', type: 'solid', width: 1.5 } },
    { source: '陆渊锦', target: '赵廷芳', lineStyle: { color: '#5a7a9a', type: 'solid', width: 1.5 } },

    // 亲子
    { source: '陆承业', target: '陆渊宁', lineStyle: { color: '#7a9e7a', width: 1.5 } },
    { source: '陆承业', target: '陆渊临', lineStyle: { color: '#7a9e7a', width: 1.5 } },
    { source: '顾婉娘', target: '陆渊宁', lineStyle: { color: '#7a9e7a', width: 1 } },
    { source: '顾婉娘', target: '陆渊临', lineStyle: { color: '#7a9e7a', width: 1 } },
    { source: '陆承运', target: '陆渊亭', lineStyle: { color: '#8a7a6a', width: 1.5 } },
    { source: '沈氏', target: '陆渊亭', lineStyle: { color: '#8a7a6a', width: 1 } },
    { source: '陆承运', target: '陆渊安', lineStyle: { color: '#8a7a6a', width: 1 } },
    { source: '顾婉卿', target: '陆渊锦', lineStyle: { color: '#943030', width: 2 } },
    { source: '顾婉卿', target: '陆渊泽', lineStyle: { color: '#943030', width: 1.5 } },
    { source: '陆渊亭', target: '陆渊安', lineStyle: { color: '#5a7a9a', width: 1 } },
    { source: '陆渊锦', target: '赵怀瑾', lineStyle: { color: '#5a7a9a', width: 1 } },

    // 姐妹
    { source: '顾婉娘', target: '顾婉卿', lineStyle: { color: '#9a6a7a', type: 'dotted', width: 2 } },

    // 兄弟谋害
    { source: '陆承运', target: '陆承业', lineStyle: { color: accent2, type: 'dashed', width: 3, curveness: 0.3 },
      label: { show: true, formatter: '谋害', color: accent2, fontSize: 11, fontWeight: 'bold' } },

    // 父子背叛
    { source: '陆承运', target: '陆渊临', lineStyle: { color: accent2, type: 'dotted', width: 1.5, curveness: 0.2 },
      label: { show: true, formatter: '收养', color: muted, fontSize: 10 } },
    { source: '陆承运', target: '陆渊宁', lineStyle: { color: accent2, type: 'dotted', width: 1.5, curveness: 0.2 },
      label: { show: true, formatter: '收养', color: muted, fontSize: 10 } },

    // 陈福→陈守正
    { source: '陈福', target: '陈守正', lineStyle: { color: muted, width: 1.5 } },

    // 陈福洞察真相→告知顾婉卿
    { source: '陈福', target: '顾婉卿', lineStyle: { color: '#943030', type: 'dotted', width: 2, curveness: 0.4 },
      label: { show: true, formatter: '告知真相', color: '#943030', fontSize: 10 } },

    // 顾婉卿→陈守正（复仇托付）
    { source: '顾婉卿', target: '陈守正', lineStyle: { color: '#943030', type: 'dashed', width: 2.5, curveness: -0.3 },
      label: { show: true, formatter: '复仇托付', color: '#c04040', fontSize: 11, fontWeight: 'bold' } },

    // 陆渊锦→陈守正（协助）
    { source: '陆渊锦', target: '陈守正', lineStyle: { color: '#943030', type: 'dashed', width: 2, curveness: -0.2 },
      label: { show: true, formatter: '知情/协助', color: '#943030', fontSize: 10 } },

    // 秋棠→陆渊临
    { source: '秋棠', target: '陆渊临', lineStyle: { color: muted, type: 'dotted', width: 1 } },

    // 林素芬→林景川
    { source: '林素芬', target: '林景川', lineStyle: { color: muted, type: 'dotted', width: 1 } },
    // 赵廷芳→赵廷玉
    { source: '赵廷芳', target: '赵廷玉', lineStyle: { color: muted, type: 'dotted', width: 1 } },
    // 宋泊川→陆渊泽
    { source: '宋泊川', target: '陆渊泽', lineStyle: { color: muted, type: 'dotted', width: 1 },
      label: { show: true, formatter: '师生', color: muted, fontSize: 10 } }
  ];

  chart.setOption({
    backgroundColor: 'transparent',
    tooltip: {
      trigger: 'item',
      backgroundColor: '#1a1a1a',
      borderColor: '#3a3529',
      textStyle: { color: '#d4c8a8', fontFamily: 'Lora, serif', fontSize: 13 },
      formatter: function(p) {
        if (p.dataType === 'node') {
          var cat = categories[p.data.category].name;
          return '<b>' + p.name + '</b><br/>' + cat;
        }
        return p.name;
      }
    },
    legend: {
      data: categories.map(function(c) { return c.name; }),
      textStyle: { color: muted, fontFamily: 'Lora, serif', fontSize: 11 },
      top: 0,
      left: 'center',
      itemWidth: 10,
      itemHeight: 10,
      itemGap: 12
    },
    animation: false,
    series: [{
      type: 'graph',
      layout: 'force',
      data: nodes,
      links: links,
      categories: categories,
      roam: true,
      draggable: true,
      label: {
        position: 'right',
        formatter: '{b}',
        fontSize: 12,
        fontFamily: 'Lora, serif',
        color: ink
      },
      force: {
        repulsion: 280,
        edgeLength: [80, 200],
        gravity: 0.12,
        layoutAnimation: false
      },
      emphasis: {
        focus: 'adjacency',
        lineStyle: { width: 4 },
        label: { fontSize: 14, fontWeight: 'bold' }
      },
      lineStyle: {
        curveness: 0.1,
        opacity: 0.8
      },
      edgeSymbol: ['none', 'arrow'],
      edgeSymbolSize: [0, 6]
    }]
  });

  window.addEventListener('resize', function() { chart.resize(); });
})();
