/**
 * Calculadora Pro - Calculator Engine v1.2
 * Soporta teclado numérico, operaciones básicas y porcentaje.
 * Formato numérico: separador de miles = punto | separador decimal = coma (convención AR)
 */
(function () {
  'use strict';

  // ===== DOM Elements =====
  const display = document.getElementById('display');
  const expression = document.getElementById('expression');
  const historyToggle = document.getElementById('historyToggle');
  const historyPanel = document.getElementById('historyPanel');
  const historyList = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistory');
  const buttons = document.querySelectorAll('.btn');
  const operatorBtns = document.querySelectorAll('.btn-operator');

  // ===== State =====
  let currentValue = '0';
  let previousValue = '';
  let operator = null;
  let shouldResetDisplay = false;
  let history = JSON.parse(localStorage.getItem('calcHistory') || '[]');

  const MAX_DIGITS = 15;

  // ===== Display =====
  function updateDisplay() {
    display.textContent = formatNumber(currentValue);
    display.classList.toggle('shrink', currentValue.length > 10);
  }

  /**
   * Formato argentino: miles con punto, decimal con coma.
   * Ej: 23232.45 → "23.232,45" | 0.5 → "0,5" | 1000 → "1.000"
   */
  function formatNumber(value) {
    if (value === 'Error') return 'Error';
    if (value === '' || value === null) return '0';

    const hasDecimal = String(value).includes('.');
    const [intPart, decPart] = hasDecimal
      ? String(value).split('.')
      : [String(value), null];

    // Separador de miles: punto  (regex inserta '.' cada 3 dígitos desde la derecha)
    const intFormatted = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.');

    // Separador decimal: coma
    return hasDecimal ? intFormatted + ',' + decPart : intFormatted;
  }

  function updateExpression() {
    if (previousValue && operator) {
      const opSymbol = { add: '+', subtract: '−', multiply: '×', divide: '÷' }[operator];
      expression.textContent = `${formatNumber(previousValue)} ${opSymbol}`;
    } else {
      expression.textContent = '';
    }
  }

  // ===== Core Operations =====
  function inputDigit(digit) {
    if (shouldResetDisplay) {
      currentValue = digit;
      shouldResetDisplay = false;
    } else {
      if (currentValue === '0' && digit !== '.') {
        currentValue = digit;
      } else {
        if (currentValue.replace(/[^0-9]/g, '').length >= MAX_DIGITS) return;
        currentValue += digit;
      }
    }
    updateDisplay();
  }

  function inputDecimal() {
    if (shouldResetDisplay) {
      currentValue = '0.';
      shouldResetDisplay = false;
      updateDisplay();
      return;
    }
    if (!currentValue.includes('.')) {
      currentValue += '.';
      updateDisplay();
    }
  }

  function handleOperator(op) {
    const current = parseFloat(currentValue);
    if (isNaN(current)) return;

    if (operator && !shouldResetDisplay) {
      calculate();
    } else {
      previousValue = currentValue;
    }

    operator = op;
    shouldResetDisplay = true;
    updateExpression();
    highlightOperator(op);
  }

  function calculate() {
    if (!operator || !previousValue) return;

    const prev = parseFloat(previousValue);
    const curr = parseFloat(currentValue);
    let result;

    switch (operator) {
      case 'add':      result = prev + curr; break;
      case 'subtract': result = prev - curr; break;
      case 'multiply': result = prev * curr; break;
      case 'divide':
        if (curr === 0) {
          showError();
          return;
        }
        result = prev / curr;
        break;
      default: return;
    }

    // Round to avoid floating point issues
    result = Math.round(result * 1e12) / 1e12;

    const opSymbol = { add: '+', subtract: '−', multiply: '×', divide: '÷' }[operator];
    const historyEntry = `${formatNumber(previousValue)} ${opSymbol} ${formatNumber(currentValue)} = ${formatNumber(String(result))}`;
    addToHistory(historyEntry, result);

    expression.textContent = `${formatNumber(previousValue)} ${opSymbol} ${formatNumber(currentValue)} =`;
    currentValue = String(result);
    previousValue = '';
    operator = null;
    shouldResetDisplay = true;
    updateDisplay();
    clearOperatorHighlight();
  }

  function handlePercent() {
    const current = parseFloat(currentValue);
    if (isNaN(current)) return;

    if (previousValue && operator) {
      // e.g., 200 + 10% → 200 + (200 * 0.1)
      currentValue = String(parseFloat(previousValue) * (current / 100));
    } else {
      currentValue = String(current / 100);
    }
    currentValue = String(Math.round(parseFloat(currentValue) * 1e12) / 1e12);
    shouldResetDisplay = true;
    updateDisplay();
  }

  function clearAll() {
    currentValue = '0';
    previousValue = '';
    operator = null;
    shouldResetDisplay = false;
    updateDisplay();
    updateExpression();
    clearOperatorHighlight();
  }

  function backspace() {
    if (shouldResetDisplay || currentValue === 'Error') {
      clearAll();
      return;
    }
    currentValue = currentValue.length > 1 ? currentValue.slice(0, -1) : '0';
    updateDisplay();
  }

  function showError() {
    currentValue = 'Error';
    previousValue = '';
    operator = null;
    shouldResetDisplay = true;
    display.textContent = 'Error';
    display.classList.add('error');
    setTimeout(() => display.classList.remove('error'), 500);
    updateExpression();
    clearOperatorHighlight();
  }

  // ===== Operator Highlight =====
  function highlightOperator(op) {
    clearOperatorHighlight();
    operatorBtns.forEach(btn => {
      if (btn.dataset.action === op) {
        btn.classList.add('active-op');
      }
    });
  }

  function clearOperatorHighlight() {
    operatorBtns.forEach(btn => btn.classList.remove('active-op'));
  }

  // ===== History =====
  function addToHistory(entry, result) {
    history.unshift({ entry, result });
    if (history.length > 20) history.pop();
    localStorage.setItem('calcHistory', JSON.stringify(history));
    renderHistory();
  }

  function renderHistory() {
    if (history.length === 0) {
      historyList.innerHTML = '<p class="history-empty">Sin operaciones aún</p>';
      return;
    }
    historyList.innerHTML = history.map((item, i) => `
      <div class="history-item" data-index="${i}" title="Click para usar resultado">
        ${item.entry.replace(/= (.+)$/, '= <span class="result">$1</span>')}
      </div>
    `).join('');

    historyList.querySelectorAll('.history-item').forEach(item => {
      item.addEventListener('click', () => {
        const idx = parseInt(item.dataset.index);
        currentValue = String(history[idx].result);
        shouldResetDisplay = true;
        updateDisplay();
      });
    });
  }

  function clearHistory() {
    history = [];
    localStorage.removeItem('calcHistory');
    renderHistory();
  }

  // ===== Button Events =====
  function handleAction(action) {
    if (/^[0-9]$/.test(action)) {
      inputDigit(action);
    } else {
      switch (action) {
        case 'decimal':  inputDecimal(); break;
        case 'clear':    clearAll(); break;
        case 'backspace': backspace(); break;
        case 'percent':  handlePercent(); break;
        case 'add':
        case 'subtract':
        case 'multiply':
        case 'divide':   handleOperator(action); break;
        case 'equals':   calculate(); break;
      }
    }
  }

  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      handleAction(btn.dataset.action);
    });

    // Ripple position tracking
    btn.addEventListener('mousemove', e => {
      const rect = btn.getBoundingClientRect();
      btn.style.setProperty('--x', ((e.clientX - rect.left) / rect.width * 100) + '%');
      btn.style.setProperty('--y', ((e.clientY - rect.top) / rect.height * 100) + '%');
    });
  });

  // ===== Keyboard Support =====
  const keyMap = {
    '0': '0', '1': '1', '2': '2', '3': '3', '4': '4',
    '5': '5', '6': '6', '7': '7', '8': '8', '9': '9',
    // Tanto el punto del teclado numérico como la coma activan el decimal
    '.': 'decimal', ',': 'decimal',
    '+': 'add', '-': 'subtract', '*': 'multiply', '/': 'divide',
    'Enter': 'equals', '=': 'equals',
    'Backspace': 'backspace', 'Delete': 'clear',
    'Escape': 'clear', '%': 'percent'
  };

  document.addEventListener('keydown', e => {
    const action = keyMap[e.key];
    if (!action) return;

    e.preventDefault();
    handleAction(action);

    // Visual feedback for keyboard press
    const targetBtn = document.querySelector(`[data-action="${action}"]`);
    if (targetBtn) {
      targetBtn.classList.add('pressed');
      setTimeout(() => targetBtn.classList.remove('pressed'), 150);
    }
  });

  // ===== History Toggle =====
  historyToggle.addEventListener('click', () => {
    historyPanel.classList.toggle('open');
    historyToggle.classList.toggle('active');
  });

  clearHistoryBtn.addEventListener('click', clearHistory);

  // ===== Init =====
  renderHistory();
  updateDisplay();
})();
