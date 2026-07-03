(function () {
  "use strict";

  var DAY_NAMES = [
    "Понедельник",
    "Вторник",
    "Среда",
    "Четверг",
    "Пятница",
    "Суббота",
    "Воскресенье"
  ];

  var MONTH_NAMES_GENITIVE = [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря"
  ];

  var STORAGE_KEY = "lifeTimePlannerData";
  var VALID_CATEGORIES = ["work", "family", "friends", "self", "household"];
  var CATEGORY_NAMES = {
    work: "Работа",
    family: "Семья",
    friends: "Друзья",
    self: "Я",
    household: "Быт"
  };
  var selectedWeekStart = getWeekStart(new Date());
  var selectedMonth = new Date(new Date().getFullYear(), new Date().getMonth(), 1);
  var editingTaskId = null;
  var completingTaskId = null;
  var movingTaskId = null;

  function normalizeDate(date) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate());
  }

  function addDays(date, days) {
    return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
  }

  function getWeekStart(date) {
    var normalizedDate = normalizeDate(date);
    var dayNumber = normalizedDate.getDay();
    var diffToMonday = dayNumber === 0 ? -6 : 1 - dayNumber;

    return addDays(normalizedDate, diffToMonday);
  }

  function getWeekEnd(date) {
    return addDays(getWeekStart(date), 6);
  }

  function getWeekDates(date) {
    var weekStart = getWeekStart(date);
    var dates = [];

    for (var index = 0; index < 7; index += 1) {
      dates.push(addDays(weekStart, index));
    }

    return dates;
  }

  function isSameDate(firstDate, secondDate) {
    return firstDate.getFullYear() === secondDate.getFullYear()
      && firstDate.getMonth() === secondDate.getMonth()
      && firstDate.getDate() === secondDate.getDate();
  }

  function isCurrentWeek(weekStart) {
    return isSameDate(weekStart, getWeekStart(new Date()));
  }

  function formatDateISO(date) {
    var year = date.getFullYear();
    var month = String(date.getMonth() + 1).padStart(2, "0");
    var day = String(date.getDate()).padStart(2, "0");

    return year + "-" + month + "-" + day;
  }

  function formatDayDate(date) {
    return date.getDate() + " " + MONTH_NAMES_GENITIVE[date.getMonth()];
  }

  function formatMinutes(minutes) {
    var hours = Math.floor(minutes / 60);
    var restMinutes = minutes % 60;

    if (hours === 0) {
      return restMinutes + " мин";
    }

    if (restMinutes === 0) {
      return hours + " ч";
    }

    return hours + " ч " + restMinutes + " мин";
  }

  function formatPercent(value) {
    if (!Number.isFinite(value)) {
      return "0,0%";
    }

    return value.toFixed(1).replace(".", ",") + "%";
  }

  function formatStartTime(hour) {
    if (!Number.isInteger(hour)) {
      return "Время не указано";
    }

    return String(hour).padStart(2, "0") + ":00";
  }

  function formatMonthLabel(date) {
    var monthNames = [
      "Январь",
      "Февраль",
      "Март",
      "Апрель",
      "Май",
      "Июнь",
      "Июль",
      "Август",
      "Сентябрь",
      "Октябрь",
      "Ноябрь",
      "Декабрь"
    ];

    return monthNames[date.getMonth()] + " " + date.getFullYear();
  }

  function isValidDateString(value) {
    var parts;
    var parsedDate;

    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
      return false;
    }

    parts = value.split("-").map(Number);
    parsedDate = new Date(parts[0], parts[1] - 1, parts[2]);

    return parsedDate.getFullYear() === parts[0]
      && parsedDate.getMonth() === parts[1] - 1
      && parsedDate.getDate() === parts[2];
  }

  function createId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }

    return "task-" + Date.now() + "-" + Math.random().toString(16).slice(2);
  }

  function isTaskObject(value) {
    return Boolean(value)
      && typeof value.id === "string"
      && typeof value.title === "string"
      && VALID_CATEGORIES.includes(value.category)
      && isValidDateString(value.date)
      && Number.isInteger(value.plannedMinutes)
      && value.plannedMinutes > 0
      && (value.plannedStartHour === undefined
        || (Number.isInteger(value.plannedStartHour)
          && value.plannedStartHour >= 0
          && value.plannedStartHour <= 24))
      && (value.actualMinutes === null || Number.isInteger(value.actualMinutes))
      && typeof value.isCompleted === "boolean"
      && typeof value.createdAt === "string"
      && typeof value.updatedAt === "string"
      && (value.completedAt === null || typeof value.completedAt === "string");
  }

  function loadData() {
    var rawData = localStorage.getItem(STORAGE_KEY);
    var parsedData;
    var validTasks;

    if (!rawData) {
      return [];
    }

    try {
      parsedData = JSON.parse(rawData);
    } catch (error) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    if (!Array.isArray(parsedData)) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([]));
      return [];
    }

    validTasks = parsedData.filter(isTaskObject);

    if (validTasks.length !== parsedData.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(validTasks));
    }

    return validTasks;
  }

  function saveData(tasks) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function getPlannedMinutesForDate(tasks, date) {
    return tasks.reduce(function (total, task) {
      if (task.date !== date) {
        return total;
      }

      return total + task.plannedMinutes;
    }, 0);
  }

  function getPlannedMinutesForDateExceptTask(tasks, date, excludedTaskId) {
    return tasks.reduce(function (total, task) {
      if (task.date !== date || task.id === excludedTaskId) {
        return total;
      }

      return total + task.plannedMinutes;
    }, 0);
  }

  function getTasksForWeek(tasks, weekStart) {
    var weekDates = getWeekDates(weekStart).map(formatDateISO);

    return tasks.filter(function (task) {
      return weekDates.includes(task.date);
    });
  }

  function getTasksForMonth(tasks, monthDate) {
    var year = monthDate.getFullYear();
    var month = monthDate.getMonth();

    return tasks.filter(function (task) {
      var parts = task.date.split("-").map(Number);

      return parts[0] === year && parts[1] - 1 === month;
    });
  }

  function addMonths(date, months) {
    return new Date(date.getFullYear(), date.getMonth() + months, 1);
  }

  function calculateWeekStats(tasks) {
    var stats = {
      plannedMinutes: 0,
      actualMinutes: 0,
      taskCount: tasks.length,
      completedCount: 0,
      completionPercent: 0
    };

    tasks.forEach(function (task) {
      stats.plannedMinutes += task.plannedMinutes;

      if (task.isCompleted) {
        stats.completedCount += 1;
        stats.actualMinutes += task.actualMinutes || 0;
      }
    });

    stats.completionPercent = stats.taskCount === 0
      ? 0
      : (stats.completedCount / stats.taskCount) * 100;

    return stats;
  }

  function calculateDayStats(tasks, date) {
    return tasks.reduce(function (stats, task) {
      if (task.date !== date) {
        return stats;
      }

      stats.plannedMinutes += task.plannedMinutes;

      if (task.isCompleted) {
        stats.actualMinutes += task.actualMinutes || 0;
      }

      return stats;
    }, {
      plannedMinutes: 0,
      actualMinutes: 0
    });
  }

  function calculateCategoryStats(tasks) {
    var stats = {};

    VALID_CATEGORIES.forEach(function (category) {
      stats[category] = {
        plannedMinutes: 0,
        actualMinutes: 0
      };
    });

    tasks.forEach(function (task) {
      stats[task.category].plannedMinutes += task.plannedMinutes;

      if (task.isCompleted) {
        stats[task.category].actualMinutes += task.actualMinutes || 0;
      }
    });

    return stats;
  }

  function findTaskById(tasks, taskId) {
    return tasks.find(function (task) {
      return task.id === taskId;
    }) || null;
  }

  function createTask(formValues) {
    var now = new Date().toISOString();

    return {
      id: createId(),
      title: formValues.title,
      category: formValues.category,
      date: formValues.date,
      plannedStartHour: formValues.plannedStartHour,
      plannedMinutes: formValues.plannedMinutes,
      actualMinutes: null,
      isCompleted: false,
      createdAt: now,
      updatedAt: now,
      completedAt: null
    };
  }

  function updateTask(task, formValues) {
    return Object.assign({}, task, {
      title: formValues.title,
      category: formValues.category,
      date: formValues.date,
      plannedStartHour: formValues.plannedStartHour,
      plannedMinutes: formValues.plannedMinutes,
      updatedAt: new Date().toISOString()
    });
  }

  function getSelectedDateForNewTask() {
    var today = normalizeDate(new Date());

    if (isCurrentWeek(selectedWeekStart)) {
      return formatDateISO(today);
    }

    return formatDateISO(selectedWeekStart);
  }

  function formatWeekRange(weekStart) {
    var weekEnd = addDays(weekStart, 6);
    var startDay = weekStart.getDate();
    var endDay = weekEnd.getDate();
    var startMonth = MONTH_NAMES_GENITIVE[weekStart.getMonth()];
    var endMonth = MONTH_NAMES_GENITIVE[weekEnd.getMonth()];
    var startYear = weekStart.getFullYear();
    var endYear = weekEnd.getFullYear();

    if (startYear !== endYear) {
      return startDay + " " + startMonth + " " + startYear
        + " - " + endDay + " " + endMonth + " " + endYear;
    }

    if (weekStart.getMonth() !== weekEnd.getMonth()) {
      return startDay + " " + startMonth + " - " + endDay + " " + endMonth + " " + endYear;
    }

    return startDay + " - " + endDay + " " + endMonth + " " + endYear;
  }

  function renderWeek() {
    var weekDates = getWeekDates(selectedWeekStart);
    var dayCards = document.querySelectorAll(".day-card");
    var weekRange = document.querySelector("[data-week-range]");
    var today = normalizeDate(new Date());
    var shouldHighlightToday = isCurrentWeek(selectedWeekStart);

    if (weekRange) {
      weekRange.textContent = formatWeekRange(selectedWeekStart);
    }

    dayCards.forEach(function (dayCard, index) {
      var date = weekDates[index];
      var dayName = dayCard.querySelector(".day-name");
      var dateElement = dayCard.querySelector("time");
      var isToday = shouldHighlightToday && isSameDate(date, today);

      dayCard.classList.toggle("is-today", isToday);
      dayCard.dataset.date = formatDateISO(date);

      if (isToday) {
        dayCard.setAttribute("aria-current", "date");
      } else {
        dayCard.removeAttribute("aria-current");
      }

      if (dayName) {
        dayName.textContent = DAY_NAMES[index];
      }

      if (dateElement) {
        dateElement.dateTime = formatDateISO(date);
        dateElement.textContent = formatDayDate(date);
      }
    });

    renderTasks();
    renderWeekStats();
    renderMonthStatsIfOpen();
  }

  function renderDayStats(weekTasks) {
    document.querySelectorAll(".day-card").forEach(function (dayCard) {
      var stats = calculateDayStats(weekTasks, dayCard.dataset.date);
      var totals = dayCard.querySelector(".day-totals");
      var dayHeader = dayCard.querySelector(".day-header");

      if (!totals) {
        totals = document.createElement("p");
        totals.className = "day-totals";
        dayHeader.append(totals);
      }

      totals.textContent = "План: " + formatMinutes(stats.plannedMinutes)
        + " / Факт: " + formatMinutes(stats.actualMinutes);
    });
  }

  function createProgressRow(category, minutes, totalMinutes) {
    var percent = totalMinutes === 0 ? 0 : (minutes / totalMinutes) * 100;
    var row = document.createElement("div");
    var header = document.createElement("div");
    var name = document.createElement("span");
    var value = document.createElement("span");
    var progress = document.createElement("progress");

    row.className = "category-progress-row";
    header.className = "category-progress-header";
    value.className = "category-progress-value";
    progress.className = "category-progress category-progress-" + category;
    progress.max = 100;
    progress.value = percent;

    name.textContent = CATEGORY_NAMES[category];
    value.textContent = formatMinutes(minutes) + " / " + formatPercent(percent);

    header.append(name, value);
    row.append(header, progress);

    return row;
  }

  function renderCategoryProgress(categoryStats, totalStats, planSelector, actualSelector) {
    var planContainer = document.querySelector(planSelector);
    var actualContainer = document.querySelector(actualSelector);

    if (planContainer) {
      planContainer.replaceChildren();
      VALID_CATEGORIES.forEach(function (category) {
        planContainer.append(createProgressRow(
          category,
          categoryStats[category].plannedMinutes,
          totalStats.plannedMinutes
        ));
      });
    }

    if (actualContainer) {
      actualContainer.replaceChildren();
      VALID_CATEGORIES.forEach(function (category) {
        actualContainer.append(createProgressRow(
          category,
          categoryStats[category].actualMinutes,
          totalStats.actualMinutes
        ));
      });
    }
  }

  function renderWeekStats() {
    var weekTasks = getTasksForWeek(loadData(), selectedWeekStart);
    var weekStats = calculateWeekStats(weekTasks);
    var categoryStats = calculateCategoryStats(weekTasks);
    var plannedElement = document.querySelector("[data-week-planned]");
    var actualElement = document.querySelector("[data-week-actual]");
    var tasksElement = document.querySelector("[data-week-tasks]");
    var completionElement = document.querySelector("[data-week-completion]");

    if (plannedElement) {
      plannedElement.textContent = formatMinutes(weekStats.plannedMinutes);
    }

    if (actualElement) {
      actualElement.textContent = formatMinutes(weekStats.actualMinutes);
    }

    if (tasksElement) {
      tasksElement.textContent = weekStats.taskCount + " / " + weekStats.completedCount;
    }

    if (completionElement) {
      completionElement.textContent = formatPercent(weekStats.completionPercent);
    }

    renderCategoryProgress(categoryStats, weekStats, "[data-category-plan]", "[data-category-actual]");
    renderDayStats(weekTasks);
  }

  function formatMonthComparison(currentStats, previousStats) {
    var plannedDiff = currentStats.plannedMinutes - previousStats.plannedMinutes;
    var actualDiff = currentStats.actualMinutes - previousStats.actualMinutes;
    var previousHasData = previousStats.taskCount > 0;

    if (!previousHasData) {
      return "В предыдущем месяце данных нет. План: "
        + formatMinutes(currentStats.plannedMinutes)
        + ", факт: " + formatMinutes(currentStats.actualMinutes)
        + ".";
    }

    return "План: " + formatComparisonDiff(plannedDiff)
      + ". Факт: " + formatComparisonDiff(actualDiff)
      + ".";
  }

  function formatComparisonDiff(diffMinutes) {
    if (diffMinutes === 0) {
      return "без изменений";
    }

    if (diffMinutes > 0) {
      return "больше на " + formatMinutes(diffMinutes);
    }

    return "меньше на " + formatMinutes(Math.abs(diffMinutes));
  }

  function renderMonthStats() {
    var tasks = loadData();
    var monthTasks = getTasksForMonth(tasks, selectedMonth);
    var previousMonth = addMonths(selectedMonth, -1);
    var previousMonthTasks = getTasksForMonth(tasks, previousMonth);
    var monthStats = calculateWeekStats(monthTasks);
    var previousStats = calculateWeekStats(previousMonthTasks);
    var categoryStats = calculateCategoryStats(monthTasks);
    var monthLabel = document.querySelector("[data-month-label]");
    var plannedElement = document.querySelector("[data-month-planned]");
    var actualElement = document.querySelector("[data-month-actual]");
    var tasksElement = document.querySelector("[data-month-tasks]");
    var completionElement = document.querySelector("[data-month-completion]");
    var comparisonElement = document.querySelector("[data-month-comparison]");

    if (monthLabel) {
      monthLabel.textContent = formatMonthLabel(selectedMonth);
    }

    if (plannedElement) {
      plannedElement.textContent = formatMinutes(monthStats.plannedMinutes);
    }

    if (actualElement) {
      actualElement.textContent = formatMinutes(monthStats.actualMinutes);
    }

    if (tasksElement) {
      tasksElement.textContent = monthStats.taskCount + " / " + monthStats.completedCount;
    }

    if (completionElement) {
      completionElement.textContent = formatPercent(monthStats.completionPercent);
    }

    if (comparisonElement) {
      comparisonElement.textContent = formatMonthComparison(monthStats, previousStats);
    }

    renderCategoryProgress(
      categoryStats,
      monthStats,
      "[data-month-category-plan]",
      "[data-month-category-actual]"
    );
  }

  function createTaskCard(task) {
    var card = document.createElement("article");
    var title = document.createElement("h4");
    var meta = document.createElement("p");
    var category = document.createElement("span");
    var startTime = document.createElement("span");
    var duration = document.createElement("span");
    var actual = document.createElement("span");
    var actions = document.createElement("div");
    var completeButton = document.createElement("button");
    var moveButton = document.createElement("button");
    var editButton = document.createElement("button");
    var deleteButton = document.createElement("button");

    card.className = "task-card task-card-" + task.category;
    card.dataset.taskId = task.id;

    if (task.isCompleted) {
      card.classList.add("is-completed");
    }

    title.textContent = task.title;
    meta.className = "task-card-meta";

    category.textContent = CATEGORY_NAMES[task.category];
    startTime.textContent = "Старт: " + formatStartTime(task.plannedStartHour);
    duration.textContent = "План: " + formatMinutes(task.plannedMinutes);
    actual.textContent = task.isCompleted
      ? "Факт: " + formatMinutes(task.actualMinutes)
      : "Факт: не указан";

    actions.className = "task-actions";

    completeButton.className = "task-action-button";
    completeButton.type = "button";
    completeButton.dataset.taskAction = "complete";
    completeButton.dataset.taskId = task.id;
    completeButton.textContent = "✓";
    completeButton.title = task.isCompleted ? "Вернуть в работу" : "Завершить";
    completeButton.setAttribute("aria-label", task.isCompleted ? "Вернуть задачу в незавершенное состояние" : "Завершить задачу");

    moveButton.className = "task-action-button";
    moveButton.type = "button";
    moveButton.dataset.taskAction = "move";
    moveButton.dataset.taskId = task.id;
    moveButton.textContent = "↪";
    moveButton.title = "Переместить";
    moveButton.setAttribute("aria-label", "Переместить задачу");

    editButton.className = "task-action-button";
    editButton.type = "button";
    editButton.dataset.taskAction = "edit";
    editButton.dataset.taskId = task.id;
    editButton.textContent = "✎";
    editButton.title = "Редактировать";
    editButton.setAttribute("aria-label", "Редактировать задачу");

    deleteButton.className = "task-action-button";
    deleteButton.type = "button";
    deleteButton.dataset.taskAction = "delete";
    deleteButton.dataset.taskId = task.id;
    deleteButton.textContent = "×";
    deleteButton.title = "Удалить";
    deleteButton.setAttribute("aria-label", "Удалить задачу");

    meta.append(category, startTime, duration, actual);
    actions.append(completeButton, moveButton, editButton, deleteButton);
    card.append(title, meta, actions);

    return card;
  }

  function resetCategoryBlock(categoryBlock) {
    var placeholder = categoryBlock.querySelector(".category-empty");
    var taskList = categoryBlock.querySelector(".task-list");
    var oldPlaceholders = Array.from(categoryBlock.querySelectorAll(":scope > p:not(.category-empty)"));

    if (!placeholder && oldPlaceholders.length > 0) {
      placeholder = oldPlaceholders.shift();
      placeholder.className = "category-empty";
    }

    oldPlaceholders.forEach(function (oldPlaceholder) {
      oldPlaceholder.remove();
    });

    if (!placeholder) {
      placeholder = document.createElement("p");
      placeholder.className = "category-empty";
      placeholder.textContent = "Задач нет";
      categoryBlock.append(placeholder);
    }

    if (!taskList) {
      taskList = document.createElement("div");
      taskList.className = "task-list";
      categoryBlock.append(taskList);
    }

    taskList.replaceChildren();
    placeholder.hidden = false;
  }

  function getCategoryBlock(dayCard, category) {
    return dayCard.querySelector(".category-" + category);
  }

  function renderTasks() {
    var tasks = loadData();
    var dayCards = document.querySelectorAll(".day-card");

    dayCards.forEach(function (dayCard) {
      VALID_CATEGORIES.forEach(function (category) {
        var categoryBlock = getCategoryBlock(dayCard, category);

        if (categoryBlock) {
          resetCategoryBlock(categoryBlock);
        }
      });
    });

    tasks.forEach(function (task) {
      var dayCard = document.querySelector('.day-card[data-date="' + task.date + '"]');
      var categoryBlock;
      var placeholder;
      var taskList;

      if (!dayCard) {
        return;
      }

      categoryBlock = getCategoryBlock(dayCard, task.category);

      if (!categoryBlock) {
        return;
      }

      placeholder = categoryBlock.querySelector(".category-empty");
      taskList = categoryBlock.querySelector(".task-list");

      if (!taskList) {
        resetCategoryBlock(categoryBlock);
        taskList = categoryBlock.querySelector(".task-list");
      }

      if (placeholder) {
        placeholder.hidden = true;
      }

      taskList.append(createTaskCard(task));
    });
  }

  function goToPreviousWeek() {
    selectedWeekStart = addDays(selectedWeekStart, -7);
    renderWeek();
  }

  function goToNextWeek() {
    selectedWeekStart = addDays(selectedWeekStart, 7);
    renderWeek();
  }

  function goToCurrentWeek() {
    selectedWeekStart = getWeekStart(new Date());
    renderWeek();
  }

  function bindWeekNavigation() {
    var previousButton = document.querySelector("[data-week-prev]");
    var nextButton = document.querySelector("[data-week-next]");
    var currentButton = document.querySelector("[data-week-current]");

    if (previousButton) {
      previousButton.addEventListener("click", goToPreviousWeek);
    }

    if (nextButton) {
      nextButton.addEventListener("click", goToNextWeek);
    }

    if (currentButton) {
      currentButton.addEventListener("click", goToCurrentWeek);
    }
  }

  function toggleWeekSummary() {
    var summary = document.querySelector("[data-week-summary]");
    var button = document.querySelector("[data-week-summary-toggle]");

    if (!summary || !button) {
      return;
    }

    summary.hidden = !summary.hidden;
    button.textContent = summary.hidden ? "Показать сводку недели" : "Скрыть сводку недели";
  }

  function bindWeekSummaryToggle() {
    var button = document.querySelector("[data-week-summary-toggle]");

    if (button) {
      button.addEventListener("click", toggleWeekSummary);
    }
  }

  function getTaskFormElements() {
    var modal = document.querySelector("[data-task-modal]");
    var form = document.querySelector("[data-task-form]");

    return {
      modal: modal,
      form: form,
      title: form ? form.elements.title : null,
      category: form ? form.elements.category : null,
      date: form ? form.elements.date : null,
      plannedHours: form ? form.elements.plannedHours : null,
      plannedStartHour: form ? form.elements.plannedStartHour : null,
      submitButton: form ? form.querySelector('button[type="submit"]') : null,
      modalTitle: document.querySelector("#task-modal-title"),
      modalLabel: document.querySelector("[data-task-modal] .section-label"),
      error: document.querySelector("[data-form-error]")
    };
  }

  function showFormError(message) {
    var elements = getTaskFormElements();

    if (!elements.error) {
      return;
    }

    elements.error.textContent = message;
    elements.error.hidden = false;
  }

  function clearFormError() {
    var elements = getTaskFormElements();

    if (!elements.error) {
      return;
    }

    elements.error.textContent = "";
    elements.error.hidden = true;
  }

  function resetTaskForm() {
    var elements = getTaskFormElements();

    if (!elements.form) {
      return;
    }

    elements.form.reset();

    if (elements.plannedHours) {
      elements.plannedHours.value = "0";
    }

    if (elements.plannedStartHour) {
      elements.plannedStartHour.value = "9";
    }

    editingTaskId = null;
    clearFormError();
  }

  function setTaskModalMode(task) {
    var elements = getTaskFormElements();
    var isEditing = Boolean(task);

    editingTaskId = isEditing ? task.id : null;

    if (elements.modalLabel) {
      elements.modalLabel.textContent = isEditing ? "Редактирование" : "Новая задача";
    }

    if (elements.modalTitle) {
      elements.modalTitle.textContent = isEditing ? "Редактировать задачу" : "Добавить задачу";
    }

    if (elements.submitButton) {
      elements.submitButton.textContent = isEditing ? "Сохранить изменения" : "Сохранить";
    }
  }

  function fillTaskForm(task) {
    var elements = getTaskFormElements();

    if (!elements.form || !task) {
      return;
    }

    elements.title.value = task.title;
    elements.category.value = task.category;
    elements.date.value = task.date;
    elements.plannedStartHour.value = String(Number.isInteger(task.plannedStartHour) ? task.plannedStartHour : 9);
    elements.plannedHours.value = String(task.plannedMinutes / 60);
  }

  function openTaskModal(date, task) {
    var elements = getTaskFormElements();

    if (!elements.modal || !elements.form) {
      return;
    }

    resetTaskForm();
    setTaskModalMode(task);

    if (task) {
      fillTaskForm(task);
    } else {
      elements.date.value = date || getSelectedDateForNewTask();
    }

    elements.modal.hidden = false;
    document.body.classList.add("modal-open");

    if (elements.title) {
      elements.title.focus();
    }
  }

  function closeTaskModal() {
    var elements = getTaskFormElements();

    if (!elements.modal) {
      return;
    }

    elements.modal.hidden = true;
    document.body.classList.remove("modal-open");
    resetTaskForm();
    setTaskModalMode(null);
  }

  function getTaskFormValues() {
    var elements = getTaskFormElements();
    var title = elements.title ? elements.title.value.trim() : "";
    var category = elements.category ? elements.category.value : "";
    var date = elements.date ? elements.date.value : "";
    var startHour = elements.plannedStartHour ? Number(elements.plannedStartHour.value) : 0;
    var hours = elements.plannedHours ? Number(elements.plannedHours.value) : 0;
    var plannedMinutes = hours * 60;

    return {
      title: title,
      category: category,
      date: date,
      plannedStartHour: startHour,
      plannedHoursValue: hours,
      plannedMinutes: plannedMinutes
    };
  }

  function validateTask(formValues) {
    if (!formValues.title) {
      return "Введите название задачи.";
    }

    if (!VALID_CATEGORIES.includes(formValues.category)) {
      return "Выберите категорию.";
    }

    if (!isValidDateString(formValues.date)) {
      return "Выберите дату.";
    }

    if (!Number.isInteger(formValues.plannedStartHour)
      || formValues.plannedStartHour < 0
      || formValues.plannedStartHour > 24) {
      return "Выберите время начала задачи от 0 до 24 часов.";
    }

    if (!Number.isInteger(formValues.plannedHoursValue)
      || formValues.plannedHoursValue < 0) {
      return "Укажите планируемые часы целым числом.";
    }

    if (!Number.isInteger(formValues.plannedMinutes) || formValues.plannedMinutes <= 0) {
      return "Планируемое время должно быть больше 0 минут.";
    }

    if (formValues.plannedMinutes < 5) {
      return "Минимальное планируемое время - 5 минут.";
    }

    if (formValues.plannedMinutes > 960) {
      return "Максимальное планируемое время задачи - 16 часов.";
    }

    return "";
  }

  function validateDayLimit(tasks, formValues, excludedTaskId) {
    var currentDayMinutes = excludedTaskId
      ? getPlannedMinutesForDateExceptTask(tasks, formValues.date, excludedTaskId)
      : getPlannedMinutesForDate(tasks, formValues.date);
    var totalDayMinutes = currentDayMinutes + formValues.plannedMinutes;
    var excessMinutes = totalDayMinutes - 960;

    if (totalDayMinutes <= 960) {
      return "";
    }

    return "На выбранную дату уже запланировано "
      + formatMinutes(currentDayMinutes)
      + ". Новая задача превышает дневной лимит 16 часов на "
      + formatMinutes(excessMinutes)
      + ".";
  }

  function handleTaskFormSubmit(event) {
    var formValues;
    var validationMessage;
    var tasks;
    var task;
    var taskIndex;

    event.preventDefault();
    clearFormError();

    formValues = getTaskFormValues();
    validationMessage = validateTask(formValues);

    if (validationMessage) {
      showFormError(validationMessage);
      return;
    }

    tasks = loadData();
    validationMessage = validateDayLimit(tasks, formValues, editingTaskId);

    if (validationMessage) {
      showFormError(validationMessage);
      return;
    }

    if (editingTaskId) {
      taskIndex = tasks.findIndex(function (item) {
        return item.id === editingTaskId;
      });

      if (taskIndex === -1) {
        showFormError("Задача не найдена. Обновите страницу.");
        return;
      }

      tasks[taskIndex] = updateTask(tasks[taskIndex], formValues);
    } else {
      task = createTask(formValues);
      tasks.push(task);
    }

    saveData(tasks);
    renderWeek();
    closeTaskModal();
  }

  function getCompleteFormElements() {
    var modal = document.querySelector("[data-complete-modal]");
    var form = document.querySelector("[data-complete-form]");

    return {
      modal: modal,
      form: form,
      title: document.querySelector("[data-complete-task-title]"),
      plan: document.querySelector("[data-complete-task-plan]"),
      actualHours: form ? form.elements.actualHours : null,
      actualMinutes: form ? form.elements.actualMinutes : null,
      error: document.querySelector("[data-complete-error]")
    };
  }

  function showCompleteError(message) {
    var elements = getCompleteFormElements();

    if (!elements.error) {
      return;
    }

    elements.error.textContent = message;
    elements.error.hidden = false;
  }

  function clearCompleteError() {
    var elements = getCompleteFormElements();

    if (!elements.error) {
      return;
    }

    elements.error.textContent = "";
    elements.error.hidden = true;
  }

  function openCompleteModal(task) {
    var elements = getCompleteFormElements();
    var plannedHours = Math.floor(task.plannedMinutes / 60);
    var plannedRestMinutes = task.plannedMinutes % 60;

    if (!elements.modal || !elements.form) {
      return;
    }

    completingTaskId = task.id;
    clearCompleteError();
    elements.form.reset();

    if (elements.title) {
      elements.title.textContent = task.title;
    }

    if (elements.plan) {
      elements.plan.textContent = "План: " + formatMinutes(task.plannedMinutes);
    }

    elements.actualHours.value = String(plannedHours);
    elements.actualMinutes.value = String(plannedRestMinutes);
    elements.modal.hidden = false;
    document.body.classList.add("modal-open");
    elements.actualHours.focus();
  }

  function closeCompleteModal() {
    var elements = getCompleteFormElements();

    if (!elements.modal) {
      return;
    }

    completingTaskId = null;
    elements.modal.hidden = true;
    document.body.classList.remove("modal-open");
    clearCompleteError();

    if (elements.form) {
      elements.form.reset();
    }
  }

  function getMoveFormElements() {
    var modal = document.querySelector("[data-move-modal]");
    var form = document.querySelector("[data-move-form]");

    return {
      modal: modal,
      form: form,
      title: document.querySelector("[data-move-task-title]"),
      moveDate: form ? form.elements.moveDate : null,
      error: document.querySelector("[data-move-error]")
    };
  }

  function showMoveError(message) {
    var elements = getMoveFormElements();

    if (!elements.error) {
      return;
    }

    elements.error.textContent = message;
    elements.error.hidden = false;
  }

  function clearMoveError() {
    var elements = getMoveFormElements();

    if (!elements.error) {
      return;
    }

    elements.error.textContent = "";
    elements.error.hidden = true;
  }

  function openMoveModal(task) {
    var elements = getMoveFormElements();

    if (!elements.modal || !elements.form) {
      return;
    }

    movingTaskId = task.id;
    clearMoveError();
    elements.form.reset();

    if (elements.title) {
      elements.title.textContent = task.title;
    }

    if (elements.moveDate) {
      elements.moveDate.value = task.date;
    }

    elements.modal.hidden = false;
    document.body.classList.add("modal-open");
    elements.moveDate.focus();
  }

  function closeMoveModal() {
    var elements = getMoveFormElements();

    if (!elements.modal) {
      return;
    }

    movingTaskId = null;
    elements.modal.hidden = true;
    document.body.classList.remove("modal-open");
    clearMoveError();

    if (elements.form) {
      elements.form.reset();
    }
  }

  function getActualMinutesFromCompleteForm() {
    var elements = getCompleteFormElements();
    var actualHours = elements.actualHours ? Number(elements.actualHours.value) : 0;
    var actualMinutes = elements.actualMinutes ? Number(elements.actualMinutes.value) : 0;

    return {
      actualHours: actualHours,
      actualMinutesValue: actualMinutes,
      totalActualMinutes: (actualHours * 60) + actualMinutes
    };
  }

  function validateActualTime(values) {
    if (!Number.isInteger(values.actualHours)
      || !Number.isInteger(values.actualMinutesValue)
      || values.actualHours < 0
      || values.actualMinutesValue < 0
      || values.actualMinutesValue > 59) {
      return "Укажите фактическое время целыми часами и минутами.";
    }

    if (values.totalActualMinutes < 1) {
      return "Фактическое время должно быть больше 0 минут.";
    }

    if (values.totalActualMinutes > 1440) {
      return "Фактическое время не может быть больше 24 часов.";
    }

    return "";
  }

  function handleCompleteFormSubmit(event) {
    var values;
    var validationMessage;
    var tasks;
    var taskIndex;
    var now;

    event.preventDefault();
    clearCompleteError();

    values = getActualMinutesFromCompleteForm();
    validationMessage = validateActualTime(values);

    if (validationMessage) {
      showCompleteError(validationMessage);
      return;
    }

    tasks = loadData();
    taskIndex = tasks.findIndex(function (task) {
      return task.id === completingTaskId;
    });

    if (taskIndex === -1) {
      showCompleteError("Задача не найдена. Обновите страницу.");
      return;
    }

    now = new Date().toISOString();
    tasks[taskIndex] = Object.assign({}, tasks[taskIndex], {
      actualMinutes: values.totalActualMinutes,
      isCompleted: true,
      completedAt: now,
      updatedAt: now
    });

    saveData(tasks);
    renderWeek();
    closeCompleteModal();
  }

  function deleteTask(taskId) {
    var tasks;
    var task;

    tasks = loadData();
    task = findTaskById(tasks, taskId);

    if (!task) {
      return;
    }

    if (!window.confirm("Удалить задачу «" + task.title + "»?")) {
      return;
    }

    saveData(tasks.filter(function (item) {
      return item.id !== taskId;
    }));
    renderWeek();
  }

  function moveTask(taskId) {
    var task = findTaskById(loadData(), taskId);

    if (!task) {
      return;
    }

    openMoveModal(task);
  }

  function handleMoveFormSubmit(event) {
    var elements;
    var newDate;
    var tasks;
    var taskIndex;
    var currentDayMinutes;
    var totalDayMinutes;

    event.preventDefault();
    clearMoveError();

    elements = getMoveFormElements();
    newDate = elements.moveDate ? elements.moveDate.value : "";

    if (!isValidDateString(newDate)) {
      showMoveError("Выберите новую дату.");
      return;
    }

    tasks = loadData();
    taskIndex = tasks.findIndex(function (task) {
      return task.id === movingTaskId;
    });

    if (taskIndex === -1) {
      showMoveError("Задача не найдена. Обновите страницу.");
      return;
    }

    currentDayMinutes = getPlannedMinutesForDateExceptTask(tasks, newDate, movingTaskId);
    totalDayMinutes = currentDayMinutes + tasks[taskIndex].plannedMinutes;

    if (totalDayMinutes > 960) {
      showMoveError("На выбранную дату уже запланировано "
        + formatMinutes(currentDayMinutes)
        + ". Перенос превысит дневной лимит 16 часов.");
      return;
    }

    tasks[taskIndex] = Object.assign({}, tasks[taskIndex], {
      date: newDate,
      updatedAt: new Date().toISOString()
    });

    saveData(tasks);
    renderWeek();
    closeMoveModal();
  }

  function editTask(taskId) {
    var task = findTaskById(loadData(), taskId);

    if (!task) {
      return;
    }

    openTaskModal(task.date, task);
  }

  function completeTask(taskId) {
    var task = findTaskById(loadData(), taskId);

    if (!task) {
      return;
    }

    if (task.isCompleted) {
      reopenTask(taskId);
      return;
    }

    openCompleteModal(task);
  }

  function reopenTask(taskId) {
    var tasks;
    var taskIndex;

    if (!window.confirm("Вернуть в незавершенное состояние?")) {
      return;
    }

    tasks = loadData();
    taskIndex = tasks.findIndex(function (task) {
      return task.id === taskId;
    });

    if (taskIndex === -1) {
      return;
    }

    tasks[taskIndex] = Object.assign({}, tasks[taskIndex], {
      actualMinutes: null,
      isCompleted: false,
      completedAt: null,
      updatedAt: new Date().toISOString()
    });

    saveData(tasks);
    renderWeek();
  }

  function handleTaskActionClick(event) {
    var button = event.target.closest("[data-task-action]");
    var action;
    var taskId;

    if (!button) {
      return;
    }

    action = button.dataset.taskAction;
    taskId = button.dataset.taskId;

    if (action === "delete") {
      deleteTask(taskId);
    }

    if (action === "edit") {
      editTask(taskId);
    }

    if (action === "move") {
      moveTask(taskId);
    }

    if (action === "complete") {
      completeTask(taskId);
    }
  }

  function syncStorageChanges(event) {
    if (event.key !== STORAGE_KEY) {
      return;
    }

    loadData();
    renderWeek();
    renderMonthStatsIfOpen();
  }

  function isMonthModalOpen() {
    var modal = document.querySelector("[data-month-modal]");

    return Boolean(modal && !modal.hidden);
  }

  function renderMonthStatsIfOpen() {
    if (isMonthModalOpen()) {
      renderMonthStats();
    }
  }

  function openMonthStatsModal() {
    var modal = document.querySelector("[data-month-modal]");

    if (!modal) {
      return;
    }

    selectedMonth = new Date(selectedWeekStart.getFullYear(), selectedWeekStart.getMonth(), 1);
    renderMonthStats();
    modal.hidden = false;
    document.body.classList.add("modal-open");
  }

  function closeMonthStatsModal() {
    var modal = document.querySelector("[data-month-modal]");

    if (!modal) {
      return;
    }

    modal.hidden = true;
    document.body.classList.remove("modal-open");
  }

  function goToPreviousMonth() {
    selectedMonth = addMonths(selectedMonth, -1);
    renderMonthStats();
  }

  function goToNextMonth() {
    selectedMonth = addMonths(selectedMonth, 1);
    renderMonthStats();
  }

  function bindTaskModal() {
    var addTaskButton = document.querySelector("[data-add-task]");
    var form = document.querySelector("[data-task-form]");
    var completeForm = document.querySelector("[data-complete-form]");
    var moveForm = document.querySelector("[data-move-form]");
    var cancelButtons = document.querySelectorAll("[data-modal-cancel]");
    var completeCancelButtons = document.querySelectorAll("[data-complete-cancel]");
    var moveCancelButtons = document.querySelectorAll("[data-move-cancel]");
    var monthOpenButton = document.querySelector("[data-month-stats-open]");
    var monthCloseButtons = document.querySelectorAll("[data-month-close]");
    var monthPrevButton = document.querySelector("[data-month-prev]");
    var monthNextButton = document.querySelector("[data-month-next]");

    if (addTaskButton) {
      addTaskButton.addEventListener("click", function () {
        openTaskModal(getSelectedDateForNewTask());
      });
    }

    document.querySelectorAll("[data-day-add-task]").forEach(function (button) {
      button.addEventListener("click", function () {
        var dayCard = button.closest(".day-card");
        var date = dayCard ? dayCard.dataset.date : "";

        openTaskModal(date || getSelectedDateForNewTask());
      });
    });

    cancelButtons.forEach(function (button) {
      button.addEventListener("click", closeTaskModal);
    });

    if (form) {
      form.addEventListener("submit", handleTaskFormSubmit);
    }

    if (completeForm) {
      completeForm.addEventListener("submit", handleCompleteFormSubmit);
    }

    if (moveForm) {
      moveForm.addEventListener("submit", handleMoveFormSubmit);
    }

    completeCancelButtons.forEach(function (button) {
      button.addEventListener("click", closeCompleteModal);
    });

    moveCancelButtons.forEach(function (button) {
      button.addEventListener("click", closeMoveModal);
    });

    if (monthOpenButton) {
      monthOpenButton.addEventListener("click", openMonthStatsModal);
    }

    monthCloseButtons.forEach(function (button) {
      button.addEventListener("click", closeMonthStatsModal);
    });

    if (monthPrevButton) {
      monthPrevButton.addEventListener("click", goToPreviousMonth);
    }

    if (monthNextButton) {
      monthNextButton.addEventListener("click", goToNextMonth);
    }

    document.addEventListener("click", handleTaskActionClick);

    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeTaskModal();
        closeCompleteModal();
        closeMoveModal();
        closeMonthStatsModal();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    loadData();
    bindWeekNavigation();
    bindWeekSummaryToggle();
    bindTaskModal();
    renderWeek();
    window.addEventListener("storage", syncStorageChanges);
  });

  window.LifeTimePlannerDates = {
    addDays: addDays,
    formatDateISO: formatDateISO,
    formatDayDate: formatDayDate,
    formatWeekRange: formatWeekRange,
    formatMonthLabel: formatMonthLabel,
    getWeekEnd: getWeekEnd,
    getWeekStart: getWeekStart,
    getWeekDates: getWeekDates,
    isSameDate: isSameDate,
    formatMinutes: formatMinutes,
    formatPercent: formatPercent
  };

  window.LifeTimePlannerStorage = {
    createTask: createTask,
    updateTask: updateTask,
    moveTask: moveTask,
    reopenTask: reopenTask,
    getPlannedMinutesForDate: getPlannedMinutesForDate,
    getPlannedMinutesForDateExceptTask: getPlannedMinutesForDateExceptTask,
    getTasksForWeek: getTasksForWeek,
    getTasksForMonth: getTasksForMonth,
    calculateCategoryStats: calculateCategoryStats,
    calculateDayStats: calculateDayStats,
    calculateWeekStats: calculateWeekStats,
    loadData: loadData,
    saveData: saveData,
    validateActualTime: validateActualTime,
    validateDayLimit: validateDayLimit,
    validateTask: validateTask,
    renderMonthStats: renderMonthStats
  };
}());
