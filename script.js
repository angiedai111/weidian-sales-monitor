// 全局变量
let salesChart;
let updateInterval = 1;
let currentGroup = 'hot';
let displayType = 'sales';
let isRunning = false;
let dataUpdateTimer;

// 生成24小时的数据结构
function generate24HourData() {
    const data = {};
    const groups = ['hot', 'new', 'all'];
    
    groups.forEach(group => {
        data[group] = { sales: [], growth: [] };
        
        // 生成24小时的数据点（每小时一个数据点）
        for (let hour = 0; hour < 24; hour++) {
            const timeStr = `${hour.toString().padStart(2, '0')}:00`;
            
            // 根据分组生成不同的销量数据
            let salesValue, growthValue;
            if (group === 'hot') {
                salesValue = Math.floor(Math.random() * 1000) + hour * 200; // 热销商品增长较快
                growthValue = Math.floor(Math.random() * 200) + 100;
            } else if (group === 'new') {
                salesValue = Math.floor(Math.random() * 500) + hour * 100; // 新品增长较慢
                growthValue = Math.floor(Math.random() * 100) + 50;
            } else { // all
                salesValue = Math.floor(Math.random() * 1500) + hour * 300; // 全部商品
                growthValue = Math.floor(Math.random() * 300) + 150;
            }
            
            data[group].sales.push({ time: timeStr, value: salesValue });
            data[group].growth.push({ time: timeStr, value: growthValue });
        }
    });
    
    return data;
}

// 模拟数据 - 24小时监控数据
let mockData = generate24HourData();

// 初始化
document.addEventListener('DOMContentLoaded', function() {
    initializeChart();
    setupEventListeners();
    startDataUpdate();
    setupMobileSupport(); // 添加移动端支持
});

// 初始化图表
function initializeChart() {
    const ctx = document.getElementById('salesChart').getContext('2d');
    
    salesChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: '商品A',
                    data: [],
                    borderColor: '#007bff',
                    backgroundColor: 'rgba(0, 123, 255, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                },
                {
                    label: '商品B',
                    data: [],
                    borderColor: '#28a745',
                    backgroundColor: 'rgba(40, 167, 69, 0.1)',
                    borderWidth: 3,
                    fill: true,
                    tension: 0.4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        usePointStyle: true,
                        padding: 15,
                        font: {
                            size: window.innerWidth <= 480 ? 12 : 14
                        }
                    }
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: 'white',
                    bodyColor: 'white',
                    borderColor: '#007bff',
                    borderWidth: 1,
                    cornerRadius: 8,
                    displayColors: true
                }
            },
            scales: {
                x: {
                    grid: {
                        color: '#f0f0f0'
                    },
                    ticks: {
                        maxTicksLimit: window.innerWidth <= 480 ? 8 : 12, // 移动端减少标签数量
                        callback: function(value, index, values) {
                            // 只显示偶数小时，减少标签密度
                            const timeStr = this.getLabelForValue(value);
                            const [hour] = timeStr.split(':');
                            return parseInt(hour) % 2 === 0 ? timeStr : '';
                        },
                        font: {
                            size: window.innerWidth <= 480 ? 10 : 12
                        }
                    }
                },
                y: {
                    grid: {
                        color: '#f0f0f0'
                    },
                    ticks: {
                        callback: function(value) {
                            return value.toLocaleString();
                        },
                        font: {
                            size: window.innerWidth <= 480 ? 10 : 12
                        }
                    }
                }
            },
            interaction: {
                mode: 'nearest',
                axis: 'x',
                intersect: false
            },
            // 移动端触摸优化
            onHover: (event, elements) => {
                if (window.innerWidth <= 768) {
                    event.native.target.style.cursor = 'pointer';
                }
            }
        }
    });
    
    updateChartData();
}

// 设置事件监听器
function setupEventListeners() {
    // 分组选择
    document.querySelectorAll('[data-group]').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('[data-group]').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            currentGroup = this.dataset.group;
            updateChartTitle(); // 修复：添加标题更新
            updateChartData();
        });
    });
    
    // 时间间隔选择
    document.querySelectorAll('[data-interval]').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('[data-interval]').forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            updateInterval = parseInt(this.dataset.interval);
            restartDataUpdate();
        });
    });
    
    // 显示类型选择
    document.querySelectorAll('input[name="display-type"]').forEach(radio => {
        radio.addEventListener('change', function() {
            displayType = this.value;
            updateChartData();
        });
    });
    
    // 修复：添加关闭按钮功能
    document.querySelector('.close-btn').addEventListener('click', function() {
        if (confirm('确定要关闭页面吗？')) {
            window.close();
        }
    });
    
    // 修复：添加主要按钮功能
    document.querySelector('.primary-btn').addEventListener('click', function() {
        if (isRunning) {
            stopDataUpdate();
            this.textContent = '开始监控';
        } else {
            startDataUpdate();
            this.textContent = '停止监控';
        }
    });
}

// 修复：添加图表标题更新功能
function updateChartTitle() {
    const groupNames = {
        'hot': '热销商品',
        'new': '新品上架',
        'all': '全部商品'
    };
    document.querySelector('.chart-title').textContent = `${groupNames[currentGroup]} 销量趋势`;
}

// 更新图表数据
function updateChartData() {
    const data = mockData[currentGroup][displayType];
    
    if (!data || data.length === 0) return;
    
    const labels = data.map(item => item.time);
    const values1 = data.map(item => item.value);
    const values2 = data.map(item => Math.floor(item.value * 0.8));
    
    salesChart.data.labels = labels;
    salesChart.data.datasets[0].data = values1;
    salesChart.data.datasets[1].data = values2;
    
    // 修复：更新数据集标签
    if (displayType === 'sales') {
        salesChart.data.datasets[0].label = '商品A 销量';
        salesChart.data.datasets[1].label = '商品B 销量';
    } else {
        salesChart.data.datasets[0].label = '商品A 增长量';
        salesChart.data.datasets[1].label = '商品B 增长量';
    }
    
    salesChart.update();
}

// 开始数据更新
function startDataUpdate() {
    if (isRunning) return;
    
    isRunning = true;
    updateData();
    
    const intervalMs = updateInterval * 60 * 1000;
    dataUpdateTimer = setInterval(updateData, intervalMs);
}

// 停止数据更新
function stopDataUpdate() {
    isRunning = false;
    if (dataUpdateTimer) {
        clearInterval(dataUpdateTimer);
        dataUpdateTimer = null;
    }
}

// 重启数据更新
function restartDataUpdate() {
    stopDataUpdate();
    startDataUpdate();
}

// 更新数据 - 24小时连续监控
function updateData() {
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();
    
    // 生成当前小时的时间标签
    const timeStr = `${currentHour.toString().padStart(2, '0')}:${currentMinute.toString().padStart(2, '0')}`;
    
    // 更新当前选中的分组数据
    if (mockData[currentGroup] && mockData[currentGroup][displayType]) {
        const currentData = mockData[currentGroup][displayType];
        
        // 查找当前小时是否已有数据点
        let existingDataPoint = currentData.find(item => {
            const [hour] = item.time.split(':');
            return parseInt(hour) === currentHour;
        });
        
        if (existingDataPoint) {
            // 如果当前小时已有数据，更新销量值
            if (displayType === 'sales') {
                existingDataPoint.value += Math.floor(Math.random() * 100) + 50;
            } else {
                existingDataPoint.value = Math.floor(Math.random() * 200) + 100;
            }
        } else {
            // 如果当前小时没有数据，添加新数据点
            const lastValue = currentData[currentData.length - 1]?.value || 0;
            let newValue;
            
            if (displayType === 'sales') {
                newValue = lastValue + Math.floor(Math.random() * 200) + 100;
            } else {
                newValue = Math.floor(Math.random() * 200) + 100;
            }
            
            currentData.push({
                time: timeStr,
                value: newValue
            });
        }
        
        // 保持24小时的数据点
        if (currentData.length > 24) {
            currentData.shift();
        }
        
        // 按时间排序
        currentData.sort((a, b) => {
            const [hourA] = a.time.split(':');
            const [hourB] = b.time.split(':');
            return parseInt(hourA) - parseInt(hourB);
        });
    }
    
    updateChartData();
    
    // 更新在线人数
    const onlineCount = Math.floor(Math.random() * 10) + 1;
    document.getElementById('onlineCount').textContent = onlineCount;
    
    // 更新监控状态信息
    updateMonitoringStatus();
} 

// 更新监控状态信息
function updateMonitoringStatus() {
    const now = new Date();
    const currentTime = now.toLocaleTimeString('zh-CN', { 
        hour12: false, 
        hour: '2-digit', 
        minute: '2-digit',
        second: '2-digit'
    });
    
    // 计算24小时总销量
    if (mockData[currentGroup] && mockData[currentGroup].sales) {
        const totalSales = mockData[currentGroup].sales.reduce((sum, item) => sum + item.value, 0);
        const avgSales = Math.floor(totalSales / mockData[currentGroup].sales.length);
        
        // 更新说明文字
        const infoText = document.querySelector('.info-text');
        if (infoText) {
            infoText.innerHTML = `
                <p>销量数据每${updateInterval}分钟记录一次，当前时间：${currentTime}</p>
                <p>24小时总销量：${totalSales.toLocaleString()}，平均每小时：${avgSales.toLocaleString()}</p>
                <p>图表内支持鼠标滚轮/手指触屏进行缩放、拖拽。</p>
            `;
        }
    }
} 

// 移动端触摸支持和响应式处理
function setupMobileSupport() {
    // 检测设备类型
    const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    
    if (isMobile || isTouchDevice) {
        // 添加触摸手势支持
        setupTouchGestures();
        
        // 优化移动端滚动
        document.body.style.overflowX = 'hidden';
        
        // 防止双击缩放
        let lastTouchEnd = 0;
        document.addEventListener('touchend', function (event) {
            const now = (new Date()).getTime();
            if (now - lastTouchEnd <= 300) {
                event.preventDefault();
            }
            lastTouchEnd = now;
        }, false);
    }
    
    // 窗口大小变化处理
    window.addEventListener('resize', handleResize);
    
    // 初始调用一次
    handleResize();
}

// 设置触摸手势
function setupTouchGestures() {
    const chartContainer = document.querySelector('.chart-container');
    let startX = 0;
    let startY = 0;
    let isDragging = false;
    
    chartContainer.addEventListener('touchstart', function(e) {
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        isDragging = false;
    });
    
    chartContainer.addEventListener('touchmove', function(e) {
        if (!isDragging) {
            const deltaX = Math.abs(e.touches[0].clientX - startX);
            const deltaY = Math.abs(e.touches[0].clientY - startY);
            
            if (deltaX > 10 || deltaY > 10) {
                isDragging = true;
            }
        }
        
        if (isDragging) {
            e.preventDefault();
        }
    });
    
    chartContainer.addEventListener('touchend', function(e) {
        if (!isDragging) {
            // 单击事件处理
            handleChartTap(e);
        }
        isDragging = false;
    });
}

// 处理图表点击
function handleChartTap(e) {
    // 可以在这里添加图表点击的交互功能
    console.log('图表被点击');
}

// 处理窗口大小变化
function handleResize() {
    const width = window.innerWidth;
    
    // 根据屏幕宽度调整图表配置
    if (salesChart) {
        // 调整字体大小
        const fontSize = width <= 480 ? 10 : width <= 768 ? 12 : 14;
        
        salesChart.options.plugins.legend.labels.font.size = fontSize;
        salesChart.options.scales.x.ticks.font.size = fontSize;
        salesChart.options.scales.y.ticks.font.size = fontSize;
        
        // 调整标签数量
        salesChart.options.scales.x.ticks.maxTicksLimit = width <= 480 ? 8 : width <= 768 ? 10 : 12;
        
        salesChart.update('none'); // 使用 'none' 模式避免动画
    }
    
    // 调整图表高度
    const chartCanvas = document.getElementById('salesChart');
    if (chartCanvas) {
        if (width <= 360) {
            chartCanvas.style.height = '200px';
        } else if (width <= 480) {
            chartCanvas.style.height = '250px';
        } else if (width <= 768) {
            chartCanvas.style.height = '300px';
        } else {
            chartCanvas.style.height = '400px';
        }
    }
} 