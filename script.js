const yearElement = document.getElementById('year');

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

const chartForm = document.getElementById('chart-form');
const chartLabelInput = document.getElementById('chart-label');
const chartValueInput = document.getElementById('chart-value');
const chartCanvas = document.getElementById('user-chart');
const chartMessage = document.getElementById('chart-message');
const chartDataList = document.getElementById('chart-data');
const clearChartButton = document.getElementById('clear-chart');

if (
  chartForm &&
  chartLabelInput &&
  chartValueInput &&
  chartCanvas &&
  chartMessage &&
  chartDataList &&
  clearChartButton
) {
  const context = chartCanvas.getContext('2d');
  const values = [];

  if (!context) {
    chartMessage.textContent = 'Your browser could not create the graph.';
    chartForm.querySelector('button').disabled = true;
  } else {
    function drawChart() {
      const height = 320;
      const barWidth = 70;
      const width = Math.max(chartCanvas.parentElement.clientWidth, values.length * barWidth);
      const pixelRatio = window.devicePixelRatio || 1;

      chartCanvas.style.width = `${width}px`;
      chartCanvas.width = width * pixelRatio;
      chartCanvas.height = height * pixelRatio;
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      context.clearRect(0, 0, width, height);

      if (values.length === 0) {
        chartCanvas.setAttribute('aria-label', 'No values have been added to the graph.');
        return;
      }

      const margin = { top: 24, right: 16, bottom: 56, left: 56 };
      const plotHeight = height - margin.top - margin.bottom;
      const maxValue = values.reduce((maximum, item) => Math.max(maximum, item.value), 1);
      const scaleMax = maxValue > Number.MAX_VALUE / 1.1 ? maxValue : maxValue * 1.1;
      const plotWidth = width - margin.left - margin.right;
      const slotWidth = plotWidth / values.length;
      const actualBarWidth = Math.min(42, slotWidth * 0.65);

      context.font = '12px Arial, sans-serif';
      context.textAlign = 'right';
      context.textBaseline = 'middle';

      for (let tick = 0; tick <= 4; tick += 1) {
        const y = margin.top + (plotHeight * tick) / 4;
        const tickValue = scaleMax * (1 - tick / 4);
        context.strokeStyle = '#e5e7eb';
        context.beginPath();
        context.moveTo(margin.left, y);
        context.lineTo(width - margin.right, y);
        context.stroke();
        context.fillStyle = '#4b5563';
        context.fillText(
          tickValue.toLocaleString(undefined, { maximumFractionDigits: 2 }),
          margin.left - 8,
          y
        );
      }

      values.forEach((item, index) => {
        const barHeight = (item.value / scaleMax) * plotHeight;
        const x = margin.left + slotWidth * index + (slotWidth - actualBarWidth) / 2;
        const y = margin.top + plotHeight - barHeight;

        context.fillStyle = '#2563eb';
        context.fillRect(x, y, actualBarWidth, barHeight);
        context.fillStyle = '#111827';
        context.textAlign = 'center';
        context.textBaseline = 'top';
        context.fillText(item.label.slice(0, 10), x + actualBarWidth / 2, height - margin.bottom + 10);
      });

      chartCanvas.setAttribute(
        'aria-label',
        `Bar graph with ${values.length} ${values.length === 1 ? 'value' : 'values'}: ${values
          .map((item) => `${item.label}, ${item.value}`)
          .join('; ')}`
      );
    }

    chartForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const label = chartLabelInput.value.trim();
      const value = Number(chartValueInput.value);

      if (!label || !Number.isFinite(value) || value < 0) {
        chartMessage.textContent = 'Enter a label and a valid number greater than or equal to zero.';
        return;
      }

      values.push({ label, value });
      chartDataList.replaceChildren(
        ...values.map((item) => {
          const entry = document.createElement('li');
          entry.textContent = `${item.label}: ${item.value}`;
          return entry;
        })
      );
      clearChartButton.disabled = false;
      chartMessage.textContent = `Added ${label} to the graph.`;
      chartForm.reset();
      drawChart();
      chartLabelInput.focus();
    });

    clearChartButton.addEventListener('click', () => {
      values.length = 0;
      chartDataList.replaceChildren();
      clearChartButton.disabled = true;
      chartMessage.textContent = 'Graph cleared. Add a value to display a new graph.';
      drawChart();
    });

    window.addEventListener('resize', drawChart);
    drawChart();
  }
}
