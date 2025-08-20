/* eslint-disable */
/* tslint:disable */

/**
 * Mock Service Worker (2.4.13).
 * @see https://github.com/mswjs/msw
 * - Please do NOT modify this file.
 * - Please do NOT serve this file on production.
 */

const INTEGRITY_CHECKSUM = '26357c79639bfa20d64c0efca2a87423'
const IS_MOCKED_RESPONSE = Symbol('isMockedResponse')
const activeClientIds = new Set()

self.addEventListener('install', function () {
  self.skipWaiting()
})

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('message', async function (event) {
  const clientId = event.source.id

  if (!clientId || !event.data) {
    return
  }

  const message = JSON.parse(event.data)

  switch (message.type) {
    case 'KEEPALIVE_REQUEST': {
      sendToClient(clientId, {
        type: 'KEEPALIVE_RESPONSE',
      })
      break
    }

    case 'INTEGRITY_CHECK_REQUEST': {
      sendToClient(clientId, {
        type: 'INTEGRITY_CHECK_RESPONSE',
        payload: INTEGRITY_CHECKSUM,
      })
      break
    }

    case 'MOCK_ACTIVATE': {
      activeClientIds.add(clientId)
      sendToClient(clientId, {
        type: 'MOCKING_ENABLED',
        payload: true,
      })
      break
    }

    case 'MOCK_DEACTIVATE': {
      activeClientIds.delete(clientId)
      break
    }

    case 'CLIENT_CLOSED': {
      activeClientIds.delete(clientId)
      break
    }
  }
})

self.addEventListener('fetch', function (event) {
  const { clientId, request } = event

  if (!clientId || !activeClientIds.has(clientId)) {
    return
  }

  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') {
    return
  }

  if (request.mode === 'navigate') {
    return
  }

  event.respondWith(
    (async function () {
      const client = await self.clients.get(clientId)

      if (!client) {
        return passthrough()
      }

      const allRequestHeaders = {}
      request.headers.forEach((value, name) => {
        allRequestHeaders[name] = value
      })

      const serializedRequest = {
        id: getRandomId(),
        url: request.url,
        method: request.method,
        headers: allRequestHeaders,
        cache: request.cache,
        mode: request.mode,
        credentials: request.credentials,
        destination: request.destination,
        integrity: request.integrity,
        redirect: request.redirect,
        referrer: request.referrer,
        referrerPolicy: request.referrerPolicy,
        body: await request.arrayBuffer(),
        bodyUsed: request.bodyUsed,
        keepalive: request.keepalive,
      }

      switch (request.method) {
        case 'HEAD':
        case 'GET': {
          break
        }

        default: {
          serializedRequest.body = await request.arrayBuffer()
        }
      }

      const reqHeaders = new Headers(request.headers)
      reqHeaders.set('accept', 'application/json')

      const response = await sendToClient(
        client,
        {
          type: 'REQUEST',
          payload: serializedRequest,
        },
        5000,
      )

      if (response) {
        return deserializeResponse(response)
      }

      return passthrough()
    })(),
  )
})

async function sendToClient(client, message, timeout = 1000) {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()

    channel.port1.onmessage = (event) => {
      if (event.data && event.data.error) {
        return reject(event.data.error)
      }

      resolve(event.data)
    }

    client.postMessage(JSON.stringify(message), [channel.port2])

    setTimeout(() => {
      reject(new Error('timeout'))
    }, timeout)
  })
}

function serializeResponse(response) {
  const headers = {}
  response.headers.forEach((value, name) => {
    headers[name] = value
  })

  const serializedResponse = {
    status: response.status,
    statusText: response.statusText,
    headers,
    body: response.body,
  }

  return serializedResponse
}

function deserializeResponse(serializedResponse) {
  const { status, statusText, headers, body } = serializedResponse

  const response = new Response(body, {
    status,
    statusText,
    headers,
  })

  Object.defineProperty(response, IS_MOCKED_RESPONSE, {
    value: true,
    enumerable: true,
  })

  return response
}

function getRandomId() {
  return `${Math.random().toString(16).slice(2)}`
}

function passthrough() {
  return
}
