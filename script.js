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

const trackSearch = document.getElementById('track-search');
const trackIdInput = document.getElementById('track-id');
const trackResult = document.getElementById('track-result');
const projectStatus = document.getElementById('project-status');
const projectReply = document.getElementById('project-reply');
const focusSearch = document.getElementById('focus-search');
const bookingForm = document.getElementById('booking-form');
const bookingMessage = document.getElementById('booking-message');
const bookingStorageKey = 'noman-automation-bookings';
const projectRegistrationForm = document.getElementById('project-registration-form');
const projectRegistrationMessage = document.getElementById('project-registration-message');

async function apiRequest(path = '', options = {}) {
  const response = await fetch(`api.php${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(result.message || 'The server request failed.');
  }
  return result;
}

const formspreeEndpoint = 'https://formspree.io/f/mjyrlpqv';

async function submitToFormspree(formData, subject, trackId) {
  formData.set('_subject', subject);
  formData.set('_replyto', String(formData.get('email') || ''));
  formData.set('track-id', trackId);

  const response = await fetch(formspreeEndpoint, {
    method: 'POST',
    body: formData,
    headers: { Accept: 'application/json' },
  });

  if (!response.ok) {
    throw new Error('Formspree submission failed.');
  }

  return response;
}

function createTrackId() {
  return `AW-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 7)
    .toUpperCase()}`;
}

const projects = {
  'AW-1001': { name: 'Website Automation', status: 'In progress — 75% complete' },
  'AW-1002': { name: 'Monthly Report System', status: 'Completed' },
  'AW-1003': { name: 'Customer Setup Workflow', status: 'In progress — 40% complete' },
};

function getSavedBookings() {
  const savedBookings = localStorage.getItem(bookingStorageKey);

  if (!savedBookings) {
    return [];
  }

  let bookings;
  try {
    bookings = JSON.parse(savedBookings);
  } catch {
    throw new Error('Saved booking data is invalid.');
  }

  if (!Array.isArray(bookings)) {
    throw new Error('Saved booking data is invalid.');
  }

  return bookings;
}

if (trackSearch && trackIdInput && trackResult && projectStatus && projectReply) {
  trackSearch.addEventListener('submit', async (event) => {
    event.preventDefault();
    const trackId = trackIdInput.value.trim().toUpperCase();

    if (!trackId) {
      trackResult.textContent = 'Please enter a Track ID.';
      projectStatus.querySelector('strong').textContent = 'Waiting for Track ID';
      projectReply.textContent = 'Enter a Track ID to check for a reply.';
      return;
    }

    let project;
    try {
      try {
        const result = await apiRequest(`?trackId=${encodeURIComponent(trackId)}`);
        project = {
          name: result.record.projectName,
          status: result.record.status,
          replyMessage: result.record.replyMessage,
        };
      } catch (error) {
        const savedBooking = getSavedBookings().find((booking) => booking.trackId === trackId);
        project = savedBooking
          ? {
              name: savedBooking.projectName,
              status: savedBooking.status,
              replyMessage: savedBooking.replyMessage,
            }
          : projects[trackId];
      }
    } catch {
      trackResult.textContent = 'Saved bookings could not be read in this browser.';
      projectStatus.querySelector('strong').textContent = 'Unable to check Track ID';
      return;
    }

    if (project) {
      trackResult.textContent = `Found ${project.name} (${trackId}).`;
      projectStatus.querySelector('strong').textContent = project.status;
      projectReply.textContent = project.replyMessage || 'No reply message yet. Please check again later.';
      document.getElementById('track-project').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } else {
      trackResult.textContent = `No project found for "${trackId}".`;
      projectStatus.querySelector('strong').textContent = 'Track ID not found';
      projectReply.textContent = '';
    }
  });
}

if (focusSearch && trackIdInput) {
  focusSearch.addEventListener('click', () => {
    trackIdInput.focus();
    trackIdInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });
}

if (bookingForm && bookingMessage) {
  bookingForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(bookingForm);
    const projectName = String(formData.get('project-name')).trim();
    const email = String(formData.get('email')).trim();
    const plan = String(formData.get('plan'));
    const country = String(formData.get('country')).trim();
    const phone = String(formData.get('phone')).trim();
    const priority = String(formData.get('priority'));
    const deadline = String(formData.get('deadline'));
    const details = String(formData.get('details')).trim();
    const trackId = createTrackId();

    try {
      await submitToFormspree(
        formData,
        `New booking: ${projectName} (${trackId})`,
        trackId
      );
      try {
        await apiRequest('', {
          method: 'POST',
          body: JSON.stringify({
            trackId,
            projectName,
            email,
            plan,
            country,
            phone,
            priority,
            deadline,
            details,
          }),
        });
      } catch {
        bookingMessage.textContent = `Thanks, ${projectName}. Your booking was sent, but online tracking could not be set up. Track ID: ${trackId}.`;
        bookingForm.reset();
        return;
      }
      bookingMessage.textContent = `Thanks, ${projectName}. Your booking was submitted successfully. Track ID: ${trackId}.`;
      bookingForm.reset();
      return;
    } catch {
      // Try the local PHP API, then browser storage, if Formspree is unavailable.
    }

    try {
      const result = await apiRequest('', {
        method: 'POST',
        body: JSON.stringify({
          projectName,
          email,
          plan,
          country,
          phone,
          priority,
          deadline,
          details,
        }),
      });
      bookingMessage.textContent = `Thanks, ${projectName}. Your booking was submitted. Track ID: ${result.record.trackId}.`;
      bookingForm.reset();
      return;
    } catch {
      // The static fallback below keeps the page usable when PHP hosting is unavailable.
    }

    try {
      const bookings = getSavedBookings();
      let trackId;

      do {
        trackId = `AW-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;
      } while (bookings.some((booking) => booking.trackId === trackId));

      bookings.push({
        trackId,
        projectName,
        email,
        plan,
        country,
        phone,
        priority,
        deadline,
        details,
        status: 'Saved in this browser — awaiting contact',
      });
      localStorage.setItem(bookingStorageKey, JSON.stringify(bookings));
      bookingMessage.textContent = `Thanks, ${projectName}. Your booking was saved in this browser. Track ID: ${trackId}. Keep this ID to check your request. This request has not been sent to our team.`;
      bookingForm.reset();
    } catch {
      bookingMessage.textContent =
        'We could not save your booking in this browser. Enable browser storage and try again.';
    }
  });
}

if (projectRegistrationForm && projectRegistrationMessage) {
  projectRegistrationForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const formData = new FormData(projectRegistrationForm);
    const clientName = String(formData.get('client-name')).trim();
    const projectName = String(formData.get('project-name')).trim();
    const projectType = String(formData.get('project-type'));
    const projectRelated = String(formData.get('project-related'));
    const finishingTime = String(formData.get('finishing-time'));
    const liftTime = String(formData.get('lift-time')).trim();
    const email = String(formData.get('email')).trim();
    const mobileNumber = String(formData.get('mobile-number')).trim();
    const whatsappNumber = String(formData.get('whatsapp-number')).trim();
    const projectDetails = String(formData.get('project-details')).trim();
    const feedbackMethod = String(formData.get('feedback-method'));
    const photoFile = formData.get('photo-id');
    let photoIdName = '';
    let photoIdData = '';

    if (photoFile instanceof File && photoFile.size > 0) {
      if (photoFile.size > 1024 * 1024) {
        projectRegistrationMessage.textContent =
          'The Photo ID must be smaller than 1 MB so it can be saved in this browser.';
        return;
      }

      photoIdName = photoFile.name;
      photoIdData = await new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Photo ID could not be read.'));
        reader.readAsDataURL(photoFile);
      });
    }

    const trackId = createTrackId();
    try {
      await submitToFormspree(
        formData,
        `New project registration: ${projectName} (${trackId})`,
        trackId
      );
      try {
        await apiRequest('', {
          method: 'POST',
          body: JSON.stringify({
            trackId,
            clientName,
            projectName,
            projectType,
            projectRelated,
            finishingTime,
            liftTime,
            email,
            mobileNumber,
            whatsappNumber,
            projectDetails,
            feedbackMethod,
            photoIdName,
            photoIdData,
            plan: 'Project Registration',
          }),
        });
      } catch {
        projectRegistrationMessage.textContent = `Thanks, ${clientName}. Your project was sent, but online tracking could not be set up. Track ID: ${trackId}.`;
        projectRegistrationForm.reset();
        return;
      }
      projectRegistrationMessage.textContent = `Thanks, ${clientName}. Your project was submitted successfully. Track ID: ${trackId}.`;

      const feedbackActions = document.getElementById('feedback-actions');
      if (feedbackActions) {
        feedbackActions.replaceChildren();
        const feedbackText = `Project submitted - Track ID: ${trackId}. Project: ${projectName}. Client: ${clientName}.`;

        if (feedbackMethod === 'Email' || feedbackMethod === 'Email and WhatsApp') {
          const emailLink = document.createElement('a');
          emailLink.className = 'btn';
          emailLink.href = `mailto:${email}?subject=${encodeURIComponent(`Project ${trackId}`)}&body=${encodeURIComponent(feedbackText)}`;
          emailLink.textContent = 'Send feedback by Email';
          feedbackActions.append(emailLink);
        }
        if ((feedbackMethod === 'WhatsApp' || feedbackMethod === 'Email and WhatsApp') && whatsappNumber) {
          const whatsappLink = document.createElement('a');
          whatsappLink.className = 'btn';
          whatsappLink.href = `https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(feedbackText)}`;
          whatsappLink.target = '_blank';
          whatsappLink.rel = 'noopener noreferrer';
          whatsappLink.textContent = 'Send feedback on WhatsApp';
          feedbackActions.append(whatsappLink);
        }
      }

      projectRegistrationForm.reset();
      return;
    } catch {
      // Try the local PHP API, then browser storage, if Formspree is unavailable.
    }

    try {
      const result = await apiRequest('', {
        method: 'POST',
        body: JSON.stringify({
          clientName,
          projectName,
          projectType,
          projectRelated,
          finishingTime,
          liftTime,
          email,
          mobileNumber,
          whatsappNumber,
          projectDetails,
          feedbackMethod,
          photoIdName,
          photoIdData,
          plan: 'Project Registration',
        }),
      });
      const trackId = result.record.trackId;
      projectRegistrationMessage.textContent = `Thanks, ${clientName}. Your project was registered. Track ID: ${trackId}.`;
      const feedbackActions = document.getElementById('feedback-actions');
      if (feedbackActions) {
        feedbackActions.replaceChildren();
        const feedbackText = `Project feedback - Track ID: ${trackId}. Project: ${projectName}. Client: ${clientName}.`;

        if (feedbackMethod === 'Email' || feedbackMethod === 'Email and WhatsApp') {
          const emailLink = document.createElement('a');
          emailLink.className = 'btn';
          emailLink.href = `mailto:${email}?subject=${encodeURIComponent(`Project ${trackId}`)}&body=${encodeURIComponent(feedbackText)}`;
          emailLink.textContent = 'Send feedback by Email';
          feedbackActions.append(emailLink);
        }
        if ((feedbackMethod === 'WhatsApp' || feedbackMethod === 'Email and WhatsApp') && whatsappNumber) {
          const whatsappLink = document.createElement('a');
          whatsappLink.className = 'btn';
          whatsappLink.href = `https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(feedbackText)}`;
          whatsappLink.target = '_blank';
          whatsappLink.rel = 'noopener noreferrer';
          whatsappLink.textContent = 'Send feedback on WhatsApp';
          feedbackActions.append(whatsappLink);
        }
      }
      projectRegistrationForm.reset();
      return;
    } catch {
      // Fall back to browser storage for static/offline hosting.
    }

    try {
      const bookings = getSavedBookings();
      let trackId;

      do {
        trackId = `AW-${Date.now().toString(36).toUpperCase()}-${Math.random()
          .toString(36)
          .slice(2, 6)
          .toUpperCase()}`;
      } while (bookings.some((booking) => booking.trackId === trackId));

      bookings.push({
        trackId,
        projectName,
        clientName,
        projectType,
        projectRelated,
        finishingTime,
        liftTime,
        email,
        mobileNumber,
        whatsappNumber,
        projectDetails,
        feedbackMethod,
        photoIdName,
        photoIdData,
        plan: 'Project Registration',
        status: 'Saved in this browser — awaiting contact',
        createdAt: new Date().toISOString(),
      });
      localStorage.setItem(bookingStorageKey, JSON.stringify(bookings));
      projectRegistrationMessage.textContent = `Thanks, ${clientName}. Your project was registered. Track ID: ${trackId}.`;
      const feedbackActions = document.getElementById('feedback-actions');
      if (feedbackActions) {
        feedbackActions.replaceChildren();
        const feedbackText = `Project feedback - Track ID: ${trackId}. Project: ${projectName}. Client: ${clientName}.`;

        if (feedbackMethod === 'Email' || feedbackMethod === 'Email and WhatsApp') {
          const emailLink = document.createElement('a');
          emailLink.className = 'btn';
          emailLink.href = `mailto:${email}?subject=${encodeURIComponent(
            `Project ${trackId}`
          )}&body=${encodeURIComponent(feedbackText)}`;
          emailLink.textContent = 'Send feedback by Email';
          feedbackActions.append(emailLink);
        }

        if (
          (feedbackMethod === 'WhatsApp' || feedbackMethod === 'Email and WhatsApp') &&
          whatsappNumber
        ) {
          const whatsappLink = document.createElement('a');
          whatsappLink.className = 'btn';
          whatsappLink.href = `https://wa.me/${whatsappNumber.replace(/\D/g, '')}?text=${encodeURIComponent(
            feedbackText
          )}`;
          whatsappLink.target = '_blank';
          whatsappLink.rel = 'noopener noreferrer';
          whatsappLink.textContent = 'Send feedback on WhatsApp';
          feedbackActions.append(whatsappLink);
        }

        if (feedbackMethod === 'Photo ID' && photoIdName) {
          const photoNote = document.createElement('span');
          photoNote.textContent = `Photo ID saved: ${photoIdName}`;
          feedbackActions.append(photoNote);
        }
      }
      projectRegistrationForm.reset();
    } catch (error) {
      projectRegistrationMessage.textContent =
        error instanceof Error
          ? 'We could not save the Photo ID or registration in this browser. Use a smaller photo and try again.'
          : 'We could not save your registration in this browser. Enable browser storage and try again.';
    }
  });
}

const savedProjectsBody = document.getElementById('saved-projects-body');
const savedProjectMessage = document.getElementById('saved-project-message');
const downloadProjectsButton = document.getElementById('download-projects');
const clearProjectsButton = document.getElementById('clear-projects');

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

async function renderSavedProjects() {
  if (!savedProjectsBody) {
    return;
  }

  let bookings;
  try {
    try {
      const result = await apiRequest('');
      bookings = result.records;
    } catch {
      bookings = getSavedBookings();
    }
  } catch {
    if (savedProjectMessage) {
      savedProjectMessage.textContent = 'Saved project records could not be read.';
    }
    return;
  }

  if (bookings.length === 0) {
    savedProjectsBody.innerHTML =
      '<tr><td colspan="5">No projects have been saved in this browser yet.</td></tr>';
    if (savedProjectMessage) {
      savedProjectMessage.textContent = '';
    }
    return;
  }

  savedProjectsBody.innerHTML = bookings
    .slice()
    .reverse()
    .map(
      (booking) => `
        <tr>
          <td><strong>${escapeHtml(booking.trackId)}</strong></td>
          <td>
            ${escapeHtml(booking.clientName || 'Not provided')}<br />
            ${escapeHtml(booking.email || 'No email')}<br />
            ${escapeHtml(booking.mobileNumber || booking.phone || 'No phone')}
          </td>
          <td>
            ${escapeHtml(booking.projectName)}<br />
            ${escapeHtml(booking.projectRelated || booking.plan || '')}
          </td>
          <td>${escapeHtml(booking.feedbackMethod || 'Not selected')}</td>
          <td>${escapeHtml(booking.status)}</td>
        </tr>
      `
    )
    .join('');

  if (savedProjectMessage) {
    savedProjectMessage.textContent = `${bookings.length} saved ${
      bookings.length === 1 ? 'record' : 'records'
    } found on this browser.`;
  }
}

if (downloadProjectsButton) {
  downloadProjectsButton.addEventListener('click', async () => {
    let bookings;
    try {
      const result = await apiRequest('');
      bookings = result.records;
    } catch {
      bookings = getSavedBookings();
    }
    const blob = new Blob([JSON.stringify(bookings, null, 2)], {
      type: 'application/json',
    });
    const downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'noman-project-records.json';
    link.click();
    URL.revokeObjectURL(downloadUrl);
    if (savedProjectMessage) {
      savedProjectMessage.textContent = 'Project records downloaded as a JSON file.';
    }
  });
}

if (clearProjectsButton) {
  clearProjectsButton.addEventListener('click', async () => {
    if (!window.confirm('Clear all saved project and booking records from this browser?')) {
      return;
    }
    try {
      await apiRequest('', { method: 'DELETE' });
    } catch {
      // Clear browser fallback even when the PHP API is unavailable.
    }
    localStorage.removeItem(bookingStorageKey);
    renderSavedProjects();
  });
}

const contactForm = document.getElementById('form');

if (contactForm) {
  const submitButton = contactForm.querySelector('button[type="submit"]');
  const contactResult = document.getElementById('contact-result');

  contactForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(contactForm);
    formData.set('_subject', 'New message from Noman Automation Services');
    formData.set('_replyto', String(formData.get('email') || ''));
    submitButton.disabled = true;
    submitButton.textContent = 'Sending...';
    contactResult.textContent = '';

    try {
      const response = await fetch(formspreeEndpoint, {
        method: 'POST',
        body: formData,
        headers: { Accept: 'application/json' },
      });
      const data = await response.json();

      if (!response.ok || data.ok === false) {
        throw new Error(data.message || 'Your message could not be sent.');
      }

      contactResult.textContent = 'Success! Your message has been sent.';
      contactForm.reset();
    } catch (error) {
      contactResult.textContent =
        error instanceof Error
          ? `Error: ${error.message}`
          : 'Something went wrong. Please try again.';
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = 'Submit';
    }
  });
}

renderSavedProjects();
