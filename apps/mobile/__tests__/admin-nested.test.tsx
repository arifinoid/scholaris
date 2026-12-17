import React from 'react';
import { fireEvent, waitFor } from '@testing-library/react-native';

import { AdminDocumentsSection } from '../src/screens/admin/AdminDocumentsSection';
import { AdminStepsSection } from '../src/screens/admin/AdminStepsSection';
import { AdminTimelineSection } from '../src/screens/admin/AdminTimelineSection';
import { renderApp } from '../src/test-utils/renderApp';
import type { ApplicationStep, DocumentRequirement, TimelineEvent } from '../src/api/types';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function document(overrides: Partial<DocumentRequirement> = {}): DocumentRequirement {
  return {
    id: 3,
    scholarship_id: 7,
    name: 'Transcript',
    is_required: true,
    description: 'Certified copy',
    sort_order: 1,
    ...overrides,
  };
}

function step(overrides: Partial<ApplicationStep> = {}): ApplicationStep {
  return {
    id: 3,
    scholarship_id: 7,
    order: 1,
    title: 'Prepare documents',
    description: 'Gather everything first',
    offset_days: 30,
    ...overrides,
  };
}

function event(overrides: Partial<TimelineEvent> = {}): TimelineEvent {
  return {
    id: 3,
    scholarship_id: 7,
    event_date: '2027-02-01T00:00:00Z',
    label: 'Application opens',
    description: 'Portal goes live',
    ...overrides,
  };
}

type Call = { url: string; method: string; body: unknown };

/**
 * Routes the nested admin endpoints and records the mutating calls so each test
 * can assert the exact method and body.
 */
function mockNested(handler: (call: Call) => Response | Promise<Response>) {
  const calls: Call[] = [];
  const spy = jest.spyOn(globalThis, 'fetch').mockImplementation((async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const body = init?.body ? JSON.parse(String(init.body)) : undefined;
    const call = { url, method, body };
    if (method !== 'GET') calls.push(call);
    return handler(call);
  }) as typeof fetch);
  return { spy, calls };
}

/** The shared GET routing for one scholarship's three nested sections. */
function readSections(seed: {
  documents?: DocumentRequirement[];
  steps?: ApplicationStep[];
  timeline?: TimelineEvent[];
}) {
  return async ({ url }: Call) => {
    if (/\/admin\/scholarships\/\d+\/documents/.test(url)) {
      return jsonResponse({ data: seed.documents ?? [] });
    }
    if (/\/admin\/scholarships\/\d+\/steps/.test(url)) {
      return jsonResponse({ data: seed.steps ?? [] });
    }
    if (/\/admin\/scholarships\/\d+\/timeline/.test(url)) {
      return jsonResponse({ data: seed.timeline ?? [] });
    }
    throw new Error(`unexpected fetch: ${url}`);
  };
}

afterEach(() => {
  jest.restoreAllMocks();
});

describe('AdminDocumentsSection', () => {
  it('creates a document from the inline form', async () => {
    const { calls } = mockNested(async ({ url, method }) => {
      if (method === 'POST' && url.includes('/admin/scholarships/7/documents')) {
        return jsonResponse({ data: document({ id: 11, name: 'Diploma' }) }, 201);
      }
      return readSections({})({ url, method, body: undefined });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(
      <AdminDocumentsSection scholarshipId={7} />,
    );

    await waitFor(() => expect(getByTestId('document-add')).toBeTruthy());
    await fireEvent.press(getByTestId('document-add'));
    await waitFor(() => expect(getByTestId('document-name')).toBeTruthy());
    await fireEvent.changeText(getByTestId('document-name'), 'Diploma');
    await fireEvent.changeText(getByTestId('document-description'), 'Final diploma');
    await fireEvent.changeText(getByTestId('document-sort-order'), '2');
    // The save handler reads the form from the last committed render.
    await waitFor(() => expect(getByDisplayValue('Diploma')).toBeTruthy());
    // The toggle is on by default; turn it off to prove the wiring.
    await fireEvent(getByTestId('document-required'), 'valueChange', false);
    await fireEvent.press(getByTestId('document-save'));

    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const create = calls.find((call) => call.method === 'POST');
    expect(create?.url).toContain('/api/v1/admin/scholarships/7/documents');
    expect(create?.body).toMatchObject({
      name: 'Diploma',
      description: 'Final diploma',
      sort_order: 2,
      is_required: false,
    });
  });

  it('updates an existing document', async () => {
    const { calls } = mockNested(async ({ url, method }) => {
      if (method === 'PUT' && url.includes('/admin/documents/3')) {
        return jsonResponse({ data: document({ name: 'Updated transcript' }) });
      }
      return readSections({ documents: [document()] })({ url, method, body: undefined });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(
      <AdminDocumentsSection scholarshipId={7} />,
    );

    await waitFor(() => expect(getByTestId('document-edit-3')).toBeTruthy());
    await fireEvent.press(getByTestId('document-edit-3'));
    await waitFor(() => expect(getByDisplayValue('Transcript')).toBeTruthy());
    await fireEvent.changeText(getByTestId('document-name'), 'Updated transcript');
    await waitFor(() => expect(getByDisplayValue('Updated transcript')).toBeTruthy());
    await fireEvent.press(getByTestId('document-save'));

    await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true));
    const update = calls.find((call) => call.method === 'PUT');
    expect(update?.url).toContain('/api/v1/admin/documents/3');
    expect(update?.body).toMatchObject({ name: 'Updated transcript', sort_order: 1 });
  });

  it('deletes a document only after the inline confirmation', async () => {
    const { calls } = mockNested(readSections({ documents: [document()] }));

    const { getByTestId } = await renderApp(<AdminDocumentsSection scholarshipId={7} />);

    await waitFor(() => expect(getByTestId('document-delete-3')).toBeTruthy());
    await fireEvent.press(getByTestId('document-delete-3'));
    await waitFor(() => expect(getByTestId('document-delete-3-confirm')).toBeTruthy());
    await fireEvent.press(getByTestId('document-delete-3-confirm'));

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
    expect(calls.find((call) => call.method === 'DELETE')?.url).toContain(
      '/api/v1/admin/documents/3',
    );
  });

  it('shows an error state when the section fails to load', async () => {
    jest
      .spyOn(globalThis, 'fetch')
      .mockImplementation(async () => jsonResponse({ message: 'Server Error' }, 500));

    const { getByTestId } = await renderApp(<AdminDocumentsSection scholarshipId={7} />);

    await waitFor(() => expect(getByTestId('documents-error')).toBeTruthy());
  });
});

describe('AdminStepsSection', () => {
  it('creates a step with its order and offset', async () => {
    const { calls } = mockNested(async ({ url, method }) => {
      if (method === 'POST' && url.includes('/admin/scholarships/7/steps')) {
        return jsonResponse({ data: step({ id: 11, title: 'Submit application' }) }, 201);
      }
      return readSections({})({ url, method, body: undefined });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(
      <AdminStepsSection scholarshipId={7} />,
    );

    await waitFor(() => expect(getByTestId('step-add')).toBeTruthy());
    await fireEvent.press(getByTestId('step-add'));
    await waitFor(() => expect(getByTestId('step-title')).toBeTruthy());
    await fireEvent.changeText(getByTestId('step-order'), '2');
    await fireEvent.changeText(getByTestId('step-title'), 'Submit application');
    await fireEvent.changeText(getByTestId('step-offset-days'), '7');
    await waitFor(() => expect(getByDisplayValue('Submit application')).toBeTruthy());
    await fireEvent.press(getByTestId('step-save'));

    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const create = calls.find((call) => call.method === 'POST');
    expect(create?.url).toContain('/api/v1/admin/scholarships/7/steps');
    expect(create?.body).toMatchObject({
      order: 2,
      title: 'Submit application',
      offset_days: 7,
      description: null,
    });
  });

  it('updates an existing step', async () => {
    const { calls } = mockNested(async ({ url, method }) => {
      if (method === 'PUT' && url.includes('/admin/steps/3')) {
        return jsonResponse({ data: step({ title: 'Updated step' }) });
      }
      return readSections({ steps: [step()] })({ url, method, body: undefined });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(
      <AdminStepsSection scholarshipId={7} />,
    );

    await waitFor(() => expect(getByTestId('step-edit-3')).toBeTruthy());
    await fireEvent.press(getByTestId('step-edit-3'));
    await waitFor(() => expect(getByDisplayValue('Prepare documents')).toBeTruthy());
    await fireEvent.changeText(getByTestId('step-title'), 'Updated step');
    await waitFor(() => expect(getByDisplayValue('Updated step')).toBeTruthy());
    await fireEvent.press(getByTestId('step-save'));

    await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true));
    const update = calls.find((call) => call.method === 'PUT');
    expect(update?.url).toContain('/api/v1/admin/steps/3');
    expect(update?.body).toMatchObject({ title: 'Updated step', order: 1, offset_days: 30 });
  });

  it('deletes a step only after the inline confirmation', async () => {
    const { calls } = mockNested(readSections({ steps: [step()] }));

    const { getByTestId } = await renderApp(<AdminStepsSection scholarshipId={7} />);

    await waitFor(() => expect(getByTestId('step-delete-3')).toBeTruthy());
    await fireEvent.press(getByTestId('step-delete-3'));
    await waitFor(() => expect(getByTestId('step-delete-3-confirm')).toBeTruthy());
    await fireEvent.press(getByTestId('step-delete-3-confirm'));

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
    expect(calls.find((call) => call.method === 'DELETE')?.url).toContain('/api/v1/admin/steps/3');
  });
});

describe('AdminTimelineSection', () => {
  it('creates a dated event, converting the date to a timestamp', async () => {
    const { calls } = mockNested(async ({ url, method }) => {
      if (method === 'POST' && url.includes('/admin/scholarships/7/timeline')) {
        return jsonResponse({ data: event({ id: 11, label: 'Results announced' }) }, 201);
      }
      return readSections({})({ url, method, body: undefined });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(
      <AdminTimelineSection scholarshipId={7} />,
    );

    await waitFor(() => expect(getByTestId('timeline-add')).toBeTruthy());
    await fireEvent.press(getByTestId('timeline-add'));
    await waitFor(() => expect(getByTestId('timeline-label')).toBeTruthy());
    await fireEvent.changeText(getByTestId('timeline-label'), 'Results announced');
    await fireEvent.changeText(getByTestId('timeline-event-date'), '2027-03-01');
    await waitFor(() => expect(getByDisplayValue('Results announced')).toBeTruthy());
    await fireEvent.press(getByTestId('timeline-save'));

    await waitFor(() => expect(calls.some((call) => call.method === 'POST')).toBe(true));
    const create = calls.find((call) => call.method === 'POST');
    expect(create?.url).toContain('/api/v1/admin/scholarships/7/timeline');
    expect(create?.body).toMatchObject({
      label: 'Results announced',
      event_date: '2027-03-01T00:00:00.000Z',
    });
  });

  it('updates an existing event', async () => {
    const { calls } = mockNested(async ({ url, method }) => {
      if (method === 'PUT' && url.includes('/admin/timeline/3')) {
        return jsonResponse({ data: event({ label: 'Updated event' }) });
      }
      return readSections({ timeline: [event()] })({ url, method, body: undefined });
    });

    const { getByTestId, getByDisplayValue } = await renderApp(
      <AdminTimelineSection scholarshipId={7} />,
    );

    await waitFor(() => expect(getByTestId('timeline-edit-3')).toBeTruthy());
    await fireEvent.press(getByTestId('timeline-edit-3'));
    await waitFor(() => expect(getByDisplayValue('Application opens')).toBeTruthy());
    await fireEvent.changeText(getByTestId('timeline-label'), 'Updated event');
    await waitFor(() => expect(getByDisplayValue('Updated event')).toBeTruthy());
    await fireEvent.press(getByTestId('timeline-save'));

    await waitFor(() => expect(calls.some((call) => call.method === 'PUT')).toBe(true));
    const update = calls.find((call) => call.method === 'PUT');
    expect(update?.url).toContain('/api/v1/admin/timeline/3');
    // The date input edits the date part only.
    expect(update?.body).toMatchObject({
      label: 'Updated event',
      event_date: '2027-02-01T00:00:00.000Z',
    });
  });

  it('deletes an event only after the inline confirmation', async () => {
    const { calls } = mockNested(readSections({ timeline: [event()] }));

    const { getByTestId } = await renderApp(<AdminTimelineSection scholarshipId={7} />);

    await waitFor(() => expect(getByTestId('timeline-delete-3')).toBeTruthy());
    await fireEvent.press(getByTestId('timeline-delete-3'));
    await waitFor(() => expect(getByTestId('timeline-delete-3-confirm')).toBeTruthy());
    await fireEvent.press(getByTestId('timeline-delete-3-confirm'));

    await waitFor(() => expect(calls.some((call) => call.method === 'DELETE')).toBe(true));
    expect(calls.find((call) => call.method === 'DELETE')?.url).toContain(
      '/api/v1/admin/timeline/3',
    );
  });
});
