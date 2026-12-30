const fs = require('fs');
const path = require('path');

const clientFilePath = path.join(__dirname, 'node_modules', 'whatsapp-web.js', 'src', 'Client.js');
let code = fs.readFileSync(clientFilePath, 'utf8');

// Patch 1: needAuthHandle
const target1 = `            const needAuthHandle = await this.pupPage.waitForFunction(
                () => {
                    const state =
                        window.require?.('WAWebSocketModel')?.Socket?.state;
                    if (
                        !state ||
                        state === 'OPENING' ||
                        state === 'UNLAUNCHED' ||
                        state === 'PAIRING'
                    ) {
                        return false;
                    }
                    return {
                        need: state === 'UNPAIRED' || state === 'UNPAIRED_IDLE',
                        state,
                    };
                },
                { timeout: authTimeout },
            );
            const needAuthentication = await needAuthHandle.jsonValue();`;

const replacement1 = `            // Logged-out browsers are redirected to the standalone /login route, whose bundle
            // never resolves WAWebSocketModel: the connection state lives on the backend event
            // bus there. Once the phone pairs, that route navigates to '/', the main bundle
            // loads and the framenavigated handler injects again with the Socket available.
            const needAuthHandle = await this.pupPage.waitForFunction(
                () => {
                    const loginRoute =
                        window.location.pathname.startsWith('/login');
                    const state = loginRoute
                        ? window.require?.('WAWebBackendEventBus')
                              ?.BackendEventBus?.socketState
                        : window.require?.('WAWebSocketModel')?.Socket?.state;
                    const need =
                        state === 'UNPAIRED' || state === 'UNPAIRED_IDLE';
                    if (
                        !state ||
                        state === 'OPENING' ||
                        state === 'UNLAUNCHED' ||
                        state === 'PAIRING' ||
                        (loginRoute && !need)
                    ) {
                        return false;
                    }
                    return { need, state, loginRoute };
                },
                { timeout: authTimeout },
            );
            const needAuthentication = await needAuthHandle.jsonValue();
            const loginRoute = needAuthentication.loginRoute === true;`;

// Patch 2: change:hasSynced listener removal in evaluate
const target2 = `                    await this.pupPage.evaluate(async () => {
                        const registrationInfo = await window
                            .require('WAWebSignalStoreApi')
                            .waSignalStore.getRegistrationInfo();`;

const replacement2 = `                    await this.pupPage.evaluate(async (loginRoute) => {
                        const registrationInfo = await window
                            .require('WAWebSignalStoreApi')
                            .waSignalStore.getRegistrationInfo();`;

const target3 = `                        // Remove QR listener once authentication succeeds
                        window
                            .require('WAWebSocketModel')
                            .Socket.on('change:hasSynced', () => {
                                window
                                    .require('WAWebConnModel')
                                    .Conn.off('change:ref', onRefChange);
                            });
                    });`;

const replacement3 = `                        // Remove QR listener once authentication succeeds. The /login
                        // route has no Socket and navigates away on success instead.
                        if (loginRoute) return;
                        window
                            .require('WAWebSocketModel')
                            .Socket.on('change:hasSynced', () => {
                                window
                                    .require('WAWebConnModel')
                                    .Conn.off('change:ref', onRefChange);
                            });
                    }, loginRoute);`;

// Patch 3: Cmd.refreshQR fallback
const target4 = `                        // refresh qr code
                        await this.pupPage.evaluate(() => {
                            window.require('WAWebCmd').Cmd.refreshQR();
                        });`;

const replacement4 = `                        // refresh qr code
                        await this.pupPage.evaluate(() => {
                            const Cmd = window.require('WAWebCmd')?.Cmd;
                            if (Cmd && typeof Cmd.refreshQR === 'function') {
                                return Cmd.refreshQR();
                            }
                            window
                                .require?.('WAWebBackendEventBus')
                                ?.BackendEventBus?.triggerRefreshQR?.();
                        });`;

// Patch 4: Main listeners on evaluate
const target5 = `            await this.pupPage.evaluate(() => {
                const Socket = window.require('WAWebSocketModel').Socket;
                const Cmd = window.require('WAWebCmd').Cmd;`;

const replacement5 = `            await this.pupPage.evaluate((loginRoute) => {
                // Clean up old listeners to prevent accumulation on re-inject
                if (window._wwjsListeners) {
                    for (const [obj, event, handler] of window._wwjsListeners) {
                        obj.off(event, handler);
                    }
                }

                if (loginRoute) {
                    const { BackendEventBus } = window.require?.(
                        'WAWebBackendEventBus',
                    ) || {};
                    if (!BackendEventBus) return;
                    const listeners = [
                        [
                            BackendEventBus,
                            'set_socket_state',
                            () => {
                                window.onAuthAppStateChangedEvent(
                                    BackendEventBus.socketState,
                                );
                            },
                        ],
                    ];
                    for (const [obj, event, handler] of listeners) {
                        obj.on(event, handler);
                    }
                    window._wwjsListeners = listeners;
                    return;
                }

                const Socket = window.require('WAWebSocketModel').Socket;
                const Cmd = window.require('WAWebCmd').Cmd;`;

const target6 = `                if (Socket.hasSynced === true && !storeInjected) {
                    window.onAppStateHasSyncedEvent();
                }
            });`;

const replacement6 = `                if (Socket.hasSynced === true && !storeInjected) {
                    window.onAppStateHasSyncedEvent();
                }
            }, loginRoute);`;

if (!code.includes(target1)) {
    console.log('Target 1 not found or already patched.');
} else {
    code = code.replace(target1, replacement1);
    code = code.replace(target2, replacement2);
    code = code.replace(target3, replacement3);
    code = code.replace(target4, replacement4);
    code = code.replace(target5, replacement5);
    code = code.replace(target6, replacement6);
    fs.writeFileSync(clientFilePath, code, 'utf8');
    console.log('Client.js successfully patched!');
}
