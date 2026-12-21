const form = document.querySelector('#booking-form');
const formMessage = document.querySelector('#form-message');
const listDate = document.querySelector('#list-date');
const listMessage = document.querySelector('#list-message');
const roomList = document.querySelector('#room-list');

// Returns the response data, or throws an Error whose `messages` can be shown to the user.
async function callApi(method, path, body) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body && JSON.stringify(body),
    });
  } catch {
    throw apiError(['Could not reach the server. Please try again.']);
  }
  if (response.status === 204) return undefined;
  let data;
  try {
    data = await response.json();
  } catch {
    // The request may still have worked, so do not say that it failed.
    throw apiError(['Could not read the server response. Reload the page to check the bookings before trying again.']);
  }
  if (!response.ok) throw apiError(data.errors.map((error) => error.message));
  return data;
}

function apiError(messages) {
  return Object.assign(new Error(messages.join(' ')), { messages });
}

// Uses textContent, never innerHTML, so text typed by users cannot run as HTML.
function createElement(tag, text) {
  const element = document.createElement(tag);
  element.textContent = text;
  return element;
}

function showMessages(container, type, messages) {
  container.className = type;
  container.replaceChildren(...messages.map((message) => createElement('p', message)));
}

async function loadRooms() {
  const rooms = await callApi('GET', '/api/rooms');
  const options = rooms.map((room) => {
    const option = createElement('option', `${room.name} (up to ${room.capacity} people)`);
    option.value = room.id;
    return option;
  });
  form.elements.roomId.replaceChildren(...options);
}

async function loadBookings() {
  const date = listDate.value;
  if (!date) {
    roomList.replaceChildren();
    showMessages(listMessage, '', ['Choose a date to see its bookings.']);
    return;
  }

  try {
    const roomBookings = await callApi('GET', `/api/bookings?date=${date}`);
    // Ignore a slow response if the user has since picked another date.
    if (date !== listDate.value) return;
    showMessages(listMessage, '', []);
    roomList.replaceChildren(...roomBookings.flatMap(renderRoom));
  } catch (error) {
    if (date !== listDate.value) return;
    roomList.replaceChildren();
    showMessages(listMessage, 'error', error.messages);
  }
}

function renderRoom({ room, bookings }) {
  const heading = createElement('h3', room.name);
  if (bookings.length === 0) return [heading, createElement('p', 'No bookings.')];

  const list = document.createElement('ul');
  list.append(...bookings.map(renderBooking));
  return [heading, list];
}

function renderBooking(booking) {
  const { startTime, endTime, title, organiserName, attendees } = booking;
  const item = createElement('li', `${startTime} to ${endTime}: ${title} (${organiserName}, attendees: ${attendees}) `);
  const button = createElement('button', 'Cancel');
  button.addEventListener('click', () => cancelBooking(booking));
  item.append(button);
  return item;
}

async function cancelBooking(booking) {
  if (!confirm(`Cancel "${booking.title}"?`)) return;
  try {
    await callApi('DELETE', `/api/bookings/${booking.id}`);
    await loadBookings();
  } catch (error) {
    // Reload first: it clears the message, and the booking may already be gone.
    await loadBookings();
    showMessages(listMessage, 'error', error.messages);
  }
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const fields = Object.fromEntries(new FormData(form));
  const button = form.querySelector('button');
  button.disabled = true;
  try {
    const booking = await callApi('POST', '/api/bookings', {
      ...fields,
      roomId: Number(fields.roomId),
      attendees: Number(fields.attendees),
    });
    showMessages(formMessage, 'success', [`Booked "${booking.title}", ${booking.startTime} to ${booking.endTime}.`]);
    listDate.value = booking.date;
    await loadBookings();
  } catch (error) {
    showMessages(formMessage, 'error', error.messages);
  } finally {
    button.disabled = false;
  }
});

listDate.addEventListener('change', loadBookings);

function today() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

form.elements.date.value = today();
listDate.value = today();
loadRooms().catch((error) => showMessages(formMessage, 'error', error.messages));
loadBookings();
