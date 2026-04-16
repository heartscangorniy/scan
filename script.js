// Инициализация jsPDF
const { jsPDF } = window.jspdf;

// Цифровая клавиатура на экране — на всех устройствах; системная клавиатура отключается только там, где она появляется (тач / coarse pointer)
let currentInput = null;
const FIELD_LABELS = {
    lastName: 'Фамилия',
    firstName: 'Имя',
    middleName: 'Отчество',
    age: 'Возраст (лет)',
    pressure: 'Давление (мм рт. ст.)',
    cholesterol: 'Холестерин (ммоль/л)'
};

let clearPatientFormTimeoutId = null;

function showScrollTopButton() {
    const btn = document.getElementById('scrollTopBtn');
    if (btn) btn.classList.add('scroll-top-btn--visible');
}

function scrollPageToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetPatientFormFields() {
    const lastName = document.getElementById('lastName');
    const firstName = document.getElementById('firstName');
    const middleName = document.getElementById('middleName');
    const age = document.getElementById('age');
    const pressure = document.getElementById('pressure');
    const cholesterol = document.getElementById('cholesterol');
    if (lastName) lastName.value = '';
    if (firstName) firstName.value = '';
    if (middleName) middleName.value = '';
    if (age) age.value = '';
    if (pressure) pressure.value = '';
    if (cholesterol) cholesterol.value = '';

    document.querySelectorAll('input[name="gender"]').forEach((r) => {
        r.checked = false;
    });
    document.querySelectorAll('input[name="smoking"]').forEach((r) => {
        r.checked = false;
    });
    document.querySelectorAll('.radio-label.selected').forEach((el) => {
        el.classList.remove('selected');
    });

    if (typeof closeVirtualKeyboard === 'function') {
        closeVirtualKeyboard();
    }
    if (typeof syncAllVirtualFieldsInputMode === 'function') {
        syncAllVirtualFieldsInputMode();
    }
}

function shouldBlockNativeKeyboard() {
    return window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
}

function getVirtualKeyboardEl() {
    return document.getElementById('virtualKeyboard');
}

function getVirtualTextKeyboardEl() {
    return document.getElementById('virtualTextKeyboard');
}

function isNumericField(el) {
    return el && el.classList.contains('numeric-field');
}

function setNumericFieldInputMode(el) {
    if (!el) return;
    const allowDec = el.getAttribute('data-allow-decimal') === 'true';
    if (shouldBlockNativeKeyboard()) {
        el.setAttribute('inputmode', 'none');
    } else {
        el.setAttribute('inputmode', allowDec ? 'decimal' : 'numeric');
    }
}

function setNameFieldInputMode(el) {
    if (!el) return;
    if (shouldBlockNativeKeyboard()) {
        el.setAttribute('inputmode', 'none');
    } else {
        el.setAttribute('inputmode', 'text');
    }
}

function setAppropriateInputMode(el) {
    if (!el) return;
    if (el.classList.contains('numeric-field')) {
        setNumericFieldInputMode(el);
    } else if (el.classList.contains('name-field')) {
        setNameFieldInputMode(el);
    }
}

function setNativeKeyboardBlocked(input, blocked) {
    if (!input) return;
    if (blocked) {
        input.setAttribute('readonly', 'readonly');
        input.setAttribute('inputmode', 'none');
    } else {
        input.removeAttribute('readonly');
        setAppropriateInputMode(input);
    }
}

function releaseOtherVirtualFields(active) {
    document.querySelectorAll('.numeric-field, .name-field').forEach((el) => {
        if (el !== active) {
            el.removeAttribute('readonly');
            setAppropriateInputMode(el);
        }
    });
}

function showVirtualKeyboard(input) {
    if (!input) return;

    releaseOtherVirtualFields(input);
    currentInput = input;
    const numPanel = getVirtualKeyboardEl();
    const textPanel = getVirtualTextKeyboardEl();
    const id = input.id;
    const isNum = isNumericField(input);

    if (isNum) {
        if (textPanel) {
            textPanel.classList.remove('is-visible');
            textPanel.setAttribute('aria-hidden', 'true');
        }
        const labelEl = document.getElementById('keyboardFieldLabel');
        if (labelEl) {
            labelEl.textContent = FIELD_LABELS[id] || 'Ввод числа';
        }
        if (numPanel) {
            numPanel.classList.toggle('no-decimal', input.getAttribute('data-allow-decimal') !== 'true');
            numPanel.classList.add('is-visible');
            numPanel.setAttribute('aria-hidden', 'false');
        }
    } else {
        if (numPanel) {
            numPanel.classList.remove('is-visible');
            numPanel.setAttribute('aria-hidden', 'true');
        }
        const textLabel = document.getElementById('textKeyboardFieldLabel');
        if (textLabel) {
            textLabel.textContent = FIELD_LABELS[id] || 'Ввод текста';
        }
        if (textPanel) {
            textPanel.classList.add('is-visible');
            textPanel.setAttribute('aria-hidden', 'false');
        }
    }

    document.body.classList.add('keyboard-open');

    if (shouldBlockNativeKeyboard()) {
        setNativeKeyboardBlocked(input, true);
    }

    requestAnimationFrame(() => {
        input.focus({ preventScroll: true });
        const len = input.value.length;
        try {
            input.setSelectionRange(len, len);
        } catch (e) { /* ignore */ }
    });
}

function closeVirtualKeyboard() {
    if (currentInput && shouldBlockNativeKeyboard()) {
        setNativeKeyboardBlocked(currentInput, false);
    }
    currentInput = null;
    [getVirtualKeyboardEl(), getVirtualTextKeyboardEl()].forEach((panel) => {
        if (panel) {
            panel.classList.remove('is-visible');
            panel.setAttribute('aria-hidden', 'true');
        }
    });
    document.body.classList.remove('keyboard-open');
    syncAllVirtualFieldsInputMode();
}

function allowsDecimalForCurrentField() {
    return currentInput && currentInput.getAttribute('data-allow-decimal') === 'true';
}

function inputKey(value) {
    if (!currentInput) return;

    if (isNumericField(currentInput)) {
        if (value === '.' && !allowsDecimalForCurrentField()) return;
        const cv = String(currentInput.value);
        let ss = currentInput.selectionStart;
        let se = currentInput.selectionEnd;
        if (ss == null || se == null) {
            ss = se = cv.length;
        }
        if (value === '.' && cv.slice(0, ss).includes('.')) return;
        if (value === '.' && cv.slice(se).includes('.')) return;
    }

    const currentValue = String(currentInput.value);
    let selectionStart = currentInput.selectionStart;
    let selectionEnd = currentInput.selectionEnd;
    if (selectionStart == null || selectionEnd == null) {
        selectionStart = selectionEnd = currentValue.length;
    }

    const newValue = currentValue.slice(0, selectionStart) + value + currentValue.slice(selectionEnd);
    currentInput.value = newValue;
    const newPosition = selectionStart + value.length;
    try {
        currentInput.setSelectionRange(newPosition, newPosition);
    } catch (e) { /* ignore */ }
    currentInput.dispatchEvent(new Event('input', { bubbles: true }));
}

function deleteKey() {
    if (!currentInput) return;

    const currentValue = String(currentInput.value);
    let selectionStart = currentInput.selectionStart;
    let selectionEnd = currentInput.selectionEnd;
    if (selectionStart == null || selectionEnd == null) {
        selectionStart = selectionEnd = currentValue.length;
    }

    if (selectionStart === selectionEnd) {
        if (selectionStart > 0) {
            const newValue = currentValue.slice(0, selectionStart - 1) + currentValue.slice(selectionStart);
            currentInput.value = newValue;
            try {
                currentInput.setSelectionRange(selectionStart - 1, selectionStart - 1);
            } catch (e) { /* ignore */ }
        }
    } else {
        const newValue = currentValue.slice(0, selectionStart) + currentValue.slice(selectionEnd);
        currentInput.value = newValue;
        try {
            currentInput.setSelectionRange(selectionStart, selectionStart);
        } catch (e) { /* ignore */ }
    }
    currentInput.dispatchEvent(new Event('input', { bubbles: true }));
}

function clearKey() {
    if (!currentInput) return;
    currentInput.value = '';
    try {
        currentInput.setSelectionRange(0, 0);
    } catch (e) { /* ignore */ }
    currentInput.dispatchEvent(new Event('input', { bubbles: true }));
}

function syncAllVirtualFieldsInputMode() {
    document.querySelectorAll('.numeric-field, .name-field').forEach((el) => {
        if (!el.hasAttribute('readonly')) {
            setAppropriateInputMode(el);
        }
    });
}

function attachKeyboardPanel(panel) {
    if (!panel) return;

    panel.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.key')) {
            e.preventDefault();
        }
    });

    panel.addEventListener('click', (e) => {
        const btn = e.target.closest('.key');
        if (!btn) return;
        const action = btn.getAttribute('data-action');
        if (action === 'delete') deleteKey();
        else if (action === 'clear') clearKey();
        else if (action === 'done') closeVirtualKeyboard();
        else if (btn.hasAttribute('data-char')) {
            inputKey(btn.getAttribute('data-char'));
        } else {
            const key = btn.getAttribute('data-key');
            if (key) inputKey(key);
        }
    });
}

function initVirtualKeyboard() {
    const numPanel = getVirtualKeyboardEl();
    const textPanel = getVirtualTextKeyboardEl();
    if (!numPanel && !textPanel) return;

    syncAllVirtualFieldsInputMode();

    document.querySelectorAll('.numeric-field, .name-field').forEach((el) => {
        el.addEventListener('focus', () => {
            showVirtualKeyboard(el);
        });
    });

    attachKeyboardPanel(numPanel);
    attachKeyboardPanel(textPanel);

    document.addEventListener('pointerdown', (e) => {
        if (e.target.closest('.virtual-keyboard')) return;
        if (e.target.closest('.numeric-field')) return;
        if (e.target.closest('.name-field')) return;
        closeVirtualKeyboard();
    }, true);

    window.addEventListener('resize', () => {
        syncAllVirtualFieldsInputMode();
    });
}

document.addEventListener('DOMContentLoaded', function () {
    initVirtualKeyboard();
});

function selectRadio(element, name, value) {
    const labels = document.querySelectorAll(`[name="${name}"]`);
    labels.forEach(label => {
        label.parentElement.classList.remove('selected');
    });
    
    element.classList.add('selected');
    const radio = element.querySelector('input[type="radio"]');
    radio.checked = true;
}

// Функции для работы с модальным окном записи к врачу
function showAppointmentQR() {
    document.getElementById('appointmentQRModal').style.display = 'block';
}

function closeAppointmentQRModal() {
    document.getElementById('appointmentQRModal').style.display = 'none';
}

// Функции для работы с модальным окном высокого риска
function showQRModal() {
    document.getElementById('qrModal').style.display = 'block';
}

function closeQRModal() {
    document.getElementById('qrModal').style.display = 'none';
}

// Закрытие модальных окон при клике вне их
window.onclick = function(event) {
    const appointmentModal = document.getElementById('appointmentQRModal');
    const riskModal = document.getElementById('qrModal');
    
    if (event.target === appointmentModal) {
        closeAppointmentQRModal();
    }
    if (event.target === riskModal) {
        closeQRModal();
    }
}

// Функция для скачивания ПУСТОГО PDF
function downloadEmptyPDF() {
    // Показываем уведомление о начале создания PDF
    const downloadBtn = document.querySelector('.download-btn');
    const originalText = downloadBtn.textContent;
    downloadBtn.textContent = '⏳ Создание PDF...';
    downloadBtn.disabled = true;

    try {
        // Создаем ПУСТОЙ PDF
        const doc = new jsPDF();
        
        // Добавляем только заголовок
        doc.setFontSize(20);
        doc.setTextColor(44, 62, 80);
        doc.text('Результаты оценки риска', 105, 50, { align: 'center' });
        
        // Добавляем сообщение о том, что PDF пустой
        doc.setFontSize(14);
        doc.setTextColor(100, 100, 100);
        doc.text('Данные не были заполнены или рассчитаны', 105, 80, { align: 'center' });
        
        // Добавляем инструкцию
        doc.setFontSize(12);
        doc.text('Пожалуйста, воспользуйтесь калькулятором на сайте', 105, 100, { align: 'center' });
        doc.text('для получения персонализированных рекомендаций', 105, 115, { align: 'center' });
        
        // Добавляем дату генерации
        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text(`Сгенерировано: ${new Date().toLocaleString('ru-RU')}`, 105, 150, { align: 'center' });
        
        // Добавляем дисклеймер
        doc.setFontSize(9);
        doc.setTextColor(21, 101, 192);
        const disclaimerText = 'Важно: Данный калькулятор предназначен только для информационных целей. Для точной диагностики и лечения обратитесь к врачу.';
        const splitDisclaimer = doc.splitTextToSize(disclaimerText, 180);
        doc.text(splitDisclaimer, 105, 180, { align: 'center' });
        
        // Сохраняем PDF
        const fileName = `Пустой_шаблон_${new Date().toISOString().split('T')[0]}.pdf`;
        doc.save(fileName);

    } catch (error) {
        console.error('Ошибка при создании PDF:', error);
        alert('Произошла ошибка при создании PDF файла. Пожалуйста, попробуйте еще раз.');
    } finally {
        // Восстанавливаем исходное состояние кнопки
        setTimeout(() => {
            downloadBtn.textContent = originalText;
            downloadBtn.disabled = false;
        }, 1000);
    }
}

// Остальной код калькулятора остается без изменений
// Улучшенная функция расчета риска на основе SCORE с адаптацией для подростков
function calculateExtendedScoreRisk(gen, age, ad, smoke, chol) {
    // Преобразуем значения
    age = parseFloat(age);
    ad = parseFloat(ad);
    chol = parseFloat(chol);
    smoke = smoke === 'smoker' ? 1 : 0;
    gen = gen === 'male' ? 0 : 1;
    
    // Для подростков 10-20 лет используем специальную адаптированную формулу
    if (age >= 10 && age <= 20) {
        return calculateTeenagerRisk(gen, age, ad, smoke, chol);
    }
    
    // Оригинальная формула SCORE для взрослых (20+ лет)
    var s0, s010, alpha, p, cs0, cs10, ncs0, ncs10, wc, wnc;
    var bchol, bsbp, bsm, cs, cs1, ncs, ncs1, r, r1;
    
    if (gen == 0) { // мужской
        alpha = -21.0; p = 4.62;  
    } else { // женский
        alpha = -28.7; p = 6.23;
    }
    
    cs0 = Math.exp(-Math.exp(alpha) * Math.pow(Math.max(age - 20.0, 0), p));
    cs10 = Math.exp(-Math.exp(alpha) * Math.pow(Math.max(age - 10.0, 0), p));
    
    if (gen == 0) { // мужской
        alpha = -25.7; p = 5.47;
    } else { // женский
        alpha = -30.0; p = 6.42;
    }
    
    ncs0 = Math.exp(-Math.exp(alpha) * Math.pow(Math.max(age - 20.0, 0), p));
    ncs10 = Math.exp(-Math.exp(alpha) * Math.pow(Math.max(age - 10.0, 0), p));
    
    // Адаптированные коэффициенты для расширенного диапазона
    bchol = 0.24;
    bsbp = 0.018;
    bsm = smoke * 0.71;
    wc = bchol * (Math.max(chol, 2.0) - 6.0) + bsbp * (Math.max(ad, 80) - 120.0) + bsm;
    
    bchol = 0.02;
    bsbp = 0.022;
    bsm = smoke * 0.63;
    wnc = bchol * (Math.max(chol, 2.0) - 6.0) + bsbp * (Math.max(ad, 80) - 120.0) + bsm;
    
    cs = Math.pow(cs0, Math.exp(wc));
    cs1 = Math.pow(cs10, Math.exp(wc));
    
    ncs = Math.pow(ncs0, Math.exp(wnc));
    ncs1 = Math.pow(ncs10, Math.exp(wnc));
    
    cs1 = cs1 / cs;
    ncs1 = ncs1 / ncs;
    
    r = 1.0 - cs1;
    r1 = 1.0 - ncs1;
    
    let result = 100.0 * (r + r1);
    
    // Корректировка для очень высоких значений у взрослых
    if (ad > 180) {
        result = result * (1 + (ad - 180) * 0.02);
    }
    
    if (chol > 8) {
        result = result * (1 + (chol - 8) * 0.08);
    }
    
    return Math.max(0.1, Math.min(result, 80));
}

// Специальная функция для расчета риска у подростков 10-20 лет
function calculateTeenagerRisk(gen, age, ad, smoke, chol) {
    let baseRisk = 0.1; // Базовый риск для подростков
    
    // Корректировка по возрасту (чем старше, тем выше риск)
    let ageFactor = (age - 10) * 0.5;
    baseRisk += ageFactor;
    
    // Корректировка по полу (мужчины имеют немного более высокий риск)
    if (gen == 0) { // мужской
        baseRisk += 0.3;
    }
    
    // Корректировка по давлению (критически важный фактор для подростков)
    if (ad >= 120 && ad < 140) {
        baseRisk += 2;
    } else if (ad >= 140 && ad < 160) {
        baseRisk += 5;
    } else if (ad >= 160 && ad < 180) {
        baseRisk += 10;
    } else if (ad >= 180) {
        baseRisk += 20; // Очень высокое давление у подростка - критический фактор
    }
    
    // Корректировка по холестерину
    if (chol >= 5.0 && chol < 6.0) {
        baseRisk += 1;
    } else if (chol >= 6.0 && chol < 7.0) {
        baseRisk += 2;
    } else if (chol >= 7.0 && chol < 8.0) {
        baseRisk += 4;
    } else if (chol >= 8.0 && chol < 9.0) {
        baseRisk += 7;
    } else if (chol >= 9.0) {
        baseRisk += 12; // Очень высокий холестерин у подростка
    }
    
    // Корректировка по курению (особенно опасно в подростковом возрасте)
    if (smoke) {
        baseRisk += 8;
    }
    
    // Комбинированный эффект экстремальных значений
    if (ad >= 180 && chol >= 8.0) {
        baseRisk += 15;
    }
    
    if (ad >= 180 && smoke) {
        baseRisk += 12;
    }
    
    if (chol >= 8.0 && smoke) {
        baseRisk += 10;
    }
    
    // Все три фактора экстремальны - максимальный риск
    if (ad >= 180 && chol >= 8.0 && smoke) {
        baseRisk += 20;
    }
    
    return Math.max(0.1, Math.min(baseRisk, 80));
}

function calculateRisk() {
    // Получаем данные пациента
    const lastName = document.getElementById('lastName').value;
    const firstName = document.getElementById('firstName').value;
    const middleName = document.getElementById('middleName').value;
    const gender = document.querySelector('input[name="gender"]:checked');
    const age = parseInt(document.getElementById('age').value);
    const smoking = document.querySelector('input[name="smoking"]:checked');
    const pressure = parseInt(document.getElementById('pressure').value);
    const cholesterol = parseFloat(document.getElementById('cholesterol').value);
    
    // Проверяем обязательные поля
    if (!lastName || !firstName || !middleName) {
        alert('Пожалуйста, заполните ФИО пациента');
        return;
    }
    
    if (!gender || !smoking) {
        alert('Пожалуйста, заполните все поля');
        return;
    }

    if (!age || age < 10 || age > 90) {
        alert('Пожалуйста, введите возраст от 10 до 90 лет');
        return;
    }
    
    if (!pressure || pressure < 60) {
        alert('Пожалуйста, введите корректное значение давления');
        return;
    }
    
    if (!cholesterol || cholesterol < 0) {
        alert('Пожалуйста, введите корректное значение холестерина');
        return;
    }
    
    // Расчет риска по улучшенной формуле SCORE
    let riskPercentage = calculateExtendedScoreRisk(
        gender.value, 
        age, 
        pressure, 
        smoking.value, 
        cholesterol
    );
    
    // Округляем до одного знака
    riskPercentage = Math.round(riskPercentage * 10) / 10;
    
    // Определяем уровень риска (с учетом подросткового возраста)
    let riskLevel, riskClass;
    
    // Для подростков используем более строгие критерии
    if (age >= 10 && age <= 20) {
        if (riskPercentage < 5) {
            riskLevel = "Низкий риск";
            riskClass = "low-risk";
        } else if (riskPercentage >= 5 && riskPercentage < 15) {
            riskLevel = "Умеренный риск";
            riskClass = "medium-risk";
        } else if (riskPercentage >= 15 && riskPercentage < 30) {
            riskLevel = "Высокий риск";
            riskClass = "high-risk";
        } else {
            riskLevel = "Очень высокий риск";
            riskClass = "very-high-risk";
        }
    } else {
        // Для взрослых стандартные критерии
        if (riskPercentage < 1) {
            riskLevel = "Низкий риск";
            riskClass = "low-risk";
        } else if (riskPercentage >= 1 && riskPercentage < 5) {
            riskLevel = "Умеренный риск";
            riskClass = "medium-risk";
        } else if (riskPercentage >= 5 && riskPercentage < 10) {
            riskLevel = "Высокий риск";
            riskClass = "high-risk";
        } else {
            riskLevel = "Очень высокий риск";
            riskClass = "very-high-risk";
        }
    }
    
    // Показываем данные пациента
    document.getElementById('patientName').textContent = `${lastName} ${firstName} ${middleName}`;
    document.getElementById('currentDate').textContent = new Date().toLocaleDateString('ru-RU');
    
    // Показываем результаты
    document.getElementById('riskPercentage').textContent = riskPercentage + '%';
    document.getElementById('riskLevel').textContent = riskLevel;
    document.getElementById('riskLevel').className = 'risk-level ' + riskClass;
    
    // Вставляем рекомендации (с учетом возраста)
    document.getElementById('recommendationsContent').innerHTML = getRecommendations(riskLevel, age);
    
    const resultEl = document.getElementById('result');
    resultEl.style.display = 'block';
    showScrollTopButton();
    /* Плавно поднимаем блок с результатами к верху окна; кнопка «Наверх» ведёт к началу страницы */
    resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    
    // Показываем модальное окно с QR-кодом для высокого и очень высокого риска
    if (riskLevel === "Высокий риск" || riskLevel === "Очень высокий риск") {
        setTimeout(() => {
            showQRModal();
        }, 1000);
    }

    if (clearPatientFormTimeoutId !== null) {
        clearTimeout(clearPatientFormTimeoutId);
    }
    clearPatientFormTimeoutId = setTimeout(() => {
        clearPatientFormTimeoutId = null;
        resetPatientFormFields();
    }, 2000);
}

function getRecommendations(riskLevel, age) {
    // Добавляем специальные рекомендации для подростков
    if (age >= 10 && age <= 20) {
        return getTeenagerRecommendations(riskLevel);
    }
    
    // Существующие рекомендации для взрослых
    if (riskLevel === "Низкий риск") {
        return `
            <h3>Рекомендации при низком риске:</h3>
            
            <h4>Питание:</h4>
            <ul>
                <li>Сбалансированная диета с низким содержанием насыщенных жиров и соли</li>
                <li>Белки: Постное мясо (куриная грудка без кожи, нежирная говядина), рыба (несколько раз в неделю)</li>
                <li>Молочные продукты: Нежирные или обезжиренные (молоко, йогурт, творог, сыр)</li>
                <li>Фрукты и овощи: Любые свежие или замороженные овощи и фрукты</li>
                <li>Цельнозерновые: Хлеб из муки грубого помола, каши</li>
                <li>Бобовые: Бобы, горох, чечевица</li>
                <li>Жиры: Умеренное количество ненасыщенных жиров, таких как оливковое и рапсовое масло, а также орехи и семена</li>
                <li>Напитки: Вода, травяные чаи, нежирные соки</li>
            </ul>
            
            <h4>Что следует ограничить или исключить:</h4>
            <ul>
                <li>Насыщенные жиры: Жирное мясо (свинина, утка), кожа птицы, жирные молочные продукты (сливки, сметана), сливочное, пальмовое и кокосовое масла</li>
                <li>Соль и натрий: Соленые и копченые продукты (колбасы, сосиски, бекон), готовые супы, чипсы, фастфуд</li>
                <li>Простые углеводы и сладости: Сахар, мед, варенье, сдоба, пирожные, шоколад</li>
                <li>Методы приготовления: Жареные блюда. Вместо них отдавайте предпочтение варке, тушению и запеканию</li>
            </ul>
        `;
    } else if (riskLevel === "Умеренный риск") {
        return `
            <h3>Рекомендации при умеренном риске:</h3>
            
            <h4>Питание:</h4>
            <ul>
                <li>Сбалансированная диета с низким содержанием насыщенных жиров и соли</li>
                <li>Белки: Постное мясо (куриная грудка без кожи, нежирная говядина), рыба (несколько раз в неделю)</li>
                <li>Молочные продукты: Нежирные или обезжиренные (молоко, йогурт, творог, сыр)</li>
                <li>Фрукты и овощи: Любые свежие или замороженные овощи и фрукты</li>
                <li>Цельнозерновые: Хлеб из муки грубого помола, каши</li>
                <li>Бобовые: Бобы, горох, чечевица</li>
                <li>Жиры: Умеренное количество ненасыщенных жиров, таких как оливковое и рапсовое масло, а также орехи и семена</li>
                <li>Напитки: Вода, травяные чаи, нежирные соки</li>
            </ul>
        `;
    } else if (riskLevel === "Высокий риск") {
        return `
            <h3>Рекомендации при высоком риске:</h3>
            
            <h4>Интенсивная модификация образа жизни:</h4>
            <ul>
                <li>Отказ от курения: Это один из самых важных шагов. Необходимо полностью исключить любые виды табачных изделий и избегать пассивного курения</li>
                <li>Всем пациентам с артериальной гипертензией (АГ): Целевой уровень — < 140/90 мм рт. ст., с возможностью снижения до < 130/80 мм рт. ст. при хорошей переносимости</li>
                <li>Пациентам моложе 65 лет (без хронической болезни почек): Целевое систолическое давление — 120-130 мм рт. ст.</li>
                <li>Пациентам 65 лет и старше (без старческой астении): Целевое систолическое давление — 130-139 мм рт. ст., если терапия хорошо переносится</li>
                <li>Поддержание нормального веса: Контроль индекса массы тела (ИМТ) и окружности талии</li>
                <li>Физическая активность: Включайте в свой режим 30 минут умеренной физической активности в большинство дней недели</li>
            </ul>
        `;
    } else {
        return `
            <h3>Рекомендации при очень высоком риске:</h3>
            
            <h4>Интенсивная модификация образа жизни:</h4>
            <ul>
                <li>Отказ от курения: Это один из самых важных шагов. Необходимо полностью исключить любые виды табачных изделий и избегать пассивного курения</li>
                <li>Всем пациентам с артериальной гипертензией (АГ): Целевой уровень — < 140/90 мм рт. ст., с возможностью снижения до < 130/80 мм рт. ст. при хорошей переносимости</li>
                <li>Пациентам моложе 65 лет (без хронической болезни почек): Целевое систолическое давление — 120-130 мм рт. ст.</li>
                <li>Пациентам 65 лет и старше (без старческой астении): Целевое систолическое давление — 130-139 мм рт. ст., если терапия хорошо переносится</li>
            </ul>
        `;
    }
}

// Специальные рекомендации для подростков
function getTeenagerRecommendations(riskLevel) {
    if (riskLevel === "Низкий риск") {
        return `
            <h3>Рекомендации для подростка при низком риске:</h3>
            <h4>Профилактические меры:</h4>
            <ul>
                <li>Поддерживайте здоровый образ жизни с регулярной физической активностью</li>
                <li>Сбалансированное питание с ограничением фастфуда и сладких напитков</li>
                <li>Регулярные профилактические осмотры у педиатра</li>
                <li>Избегайте начала курения и употребления алкоголя</li>
            </ul>
        `;
    } else if (riskLevel === "Умеренный риск") {
        return `
            <h3>Рекомендации для подростка при умеренном риске:</h3>
            <h4>Необходимые действия:</h4>
            <ul>
                <li>Срочная консультация педиатра и кардиолога</li>
                <li>Коррекция образа жизни под наблюдением специалистов</li>
                <li>Регулярный контроль артериального давления</li>
                <li>Обследование липидного профиля</li>
                <li>Обязательный отказ от вредных привычек</li>
            </ul>
        `;
    } else {
        return `
            <h3>Рекомендации для подростка при высоком риске:</h3>
            <h4>Срочные меры:</h4>
            <ul>
                <li>НЕМЕДЛЕННОЕ обращение к детскому кардиологу</li>
                <li>Стационарное обследование и лечение</li>
                <li>Интенсивная медикаментозная терапия</li>
                <li>Постоянный мониторинг показателей</li>
                <li>Строжайшая диета и режим</li>
            </ul>
        `;
    }
}
