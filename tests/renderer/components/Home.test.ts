import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { ref } from 'vue';

import BottomNav from '@/renderer/components/home/BottomNav.vue';
import SessionNotes from '@/renderer/components/SessionNotes.vue';
import SettingsPopup from '@/renderer/components/SettingsPopup.vue';
import VaultPicker from '@/renderer/components/VaultPicker.vue';
import { useNotifications } from '@/renderer/composables/ui/useNotifications';
import { i18n } from '@/renderer/i18n';
// Found by the real component, so each $emit is checked against the events it declares.
import type * as Store from '@/renderer/store';
import type { Settings } from '@/renderer/store/types';
import { mountWithI18n, nth } from '@test-utils';

const mockGetMeditations = vi.fn<typeof Store.getMeditations>();
const mockCreateMeditation = vi.fn<typeof Store.createMeditation>();
const mockGetVaultPath = vi.fn<typeof Store.findVaultPath>();
const mockGetSettings = vi.fn<typeof Store.getSettings>();
const mockCloseVault = vi.fn<typeof Store.closeVault>();
const mockCanChooseVault = vi.fn<typeof Store.vaultIsPickable>();
vi.mock('@/renderer/store', () => ({
    getMeditations: () => mockGetMeditations(),
    createMeditation: (...args: Parameters<typeof Store.createMeditation>) => mockCreateMeditation(...args),
    findVaultPath: () => mockGetVaultPath(),
    getSettings: () => mockGetSettings(),
    closeVault: () => mockCloseVault(),
    vaultIsPickable: () => mockCanChooseVault(),
}));

const mockIsDesktop = vi.fn<() => boolean>().mockReturnValue(false);

vi.mock('@/renderer/utils/platform', () => ({ isDesktop: () => mockIsDesktop() }));

const mockLogError = vi.fn<(...args: unknown[]) => void>();

vi.mock('@/renderer/utils/logger', () => ({
    log: { error: (...args: unknown[]) => mockLogError(...args), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const meditationActive = ref(false);
const showNotes = ref(false);
const showBellConfig = ref(false);
const bellEnabled = ref(false);
const isCustomDuration = ref(false);
const completedMeditationDuration = ref(900);
const completedAt = ref(Date.UTC(2026, 9, 17, 22, 30));

const mockStartMeditation = vi.fn();
const mockStopMeditation = vi.fn();
const mockCleanup = vi.fn();
const mockRestoreSession = vi.fn(() => Promise.resolve());
const mockSelectPresetDuration = vi.fn();
const mockEnableCustomDuration = vi.fn();
const mockApplyCustomDuration = vi.fn();
const mockCancelCustomDuration = vi.fn();
const mockSelectBellSound = vi.fn();
const mockSelectBellSoundFromDropdown = vi.fn();

vi.mock('@/renderer/composables/useMeditationSession', () => ({
    useMeditationSession: () => ({
        meditationActive,
        meditationSeconds: ref(0),
        selectedDuration: ref(10),
        isCustomDuration,
        customDurationValue: ref(10),
        bellEnabled,
        bellInterval: ref(10),
        bellSound: ref('1'),
        showBellConfig,
        completedMeditationDuration,
        completedAt,
        showNotes,
        meditationAnimationIdx: ref(0),
        selectPresetDuration: mockSelectPresetDuration,
        enableCustomDuration: mockEnableCustomDuration,
        applyCustomDuration: mockApplyCustomDuration,
        cancelCustomDuration: mockCancelCustomDuration,
        selectBellSound: mockSelectBellSound,
        selectBellSoundFromDropdown: mockSelectBellSoundFromDropdown,
        startMeditation: mockStartMeditation,
        stopMeditation: mockStopMeditation,
        restoreSession: mockRestoreSession,
        cleanup: mockCleanup,
        formatTime: (seconds: number) => `t:${seconds}`,
    }),
}));

const Home = (await import('@/renderer/components/Home.vue')).default;

const settings: Settings = { theme: 'light', language: 'fr' };

const stubs = {
    VaultPicker: { name: 'VaultPicker', template: '<div class="vault-picker-stub" />' },
    BottomNav: { name: 'BottomNav', template: '<div class="bottom-nav-stub" />' },
    SessionNotes: { name: 'SessionNotes', template: '<div class="session-notes-stub" />' },
    MeditationOverlay: { name: 'MeditationOverlay', template: '<div class="overlay-stub" />' },
    EmotionTracker: { name: 'EmotionTracker', template: '<div class="emotion-tracker-stub" />' },
    MeditationCalendar: { name: 'MeditationCalendar', template: '<div class="calendar-stub" />' },
    ZenPhilosophy: { name: 'ZenPhilosophy', template: '<div class="philosophy-stub" />' },
    SettingsPopup: { name: 'SettingsPopup', template: '<div class="settings-stub" />' },
};

const { notifications, dismiss } = useNotifications();

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));
const shown = (): string[] => notifications.value.map((notification) => notification.message);
const mountHome = () => mountWithI18n(Home, { global: { stubs } });

async function mountWithVault() {
    const wrapper = mountHome();
    wrapper.findComponent(VaultPicker).vm.$emit('opened', '/vault');
    await settle();
    await wrapper.vm.$nextTick();
    return wrapper;
}

beforeEach(() => {
    vi.clearAllMocks();
    for (const notification of [...notifications.value]) dismiss(notification.id);
    meditationActive.value = false;
    showNotes.value = false;
    showBellConfig.value = false;
    bellEnabled.value = false;
    isCustomDuration.value = false;
    mockGetMeditations.mockResolvedValue({ meditations: [] });
    mockGetSettings.mockResolvedValue(settings);
    mockCreateMeditation.mockResolvedValue({
        message: 'ok',
        meditation: { date: '2026-01-01', duration: 15, notes: '' },
    });
    mockGetVaultPath.mockResolvedValue(null);
    mockCloseVault.mockResolvedValue(undefined);
    mockCanChooseVault.mockResolvedValue(true);
});

afterEach(() => {
    vi.useRealTimers();
});

describe('Home', () => {
    describe('opening a vault', () => {
        it('shows only the picker until a vault is open', () => {
            const wrapper = mountHome();

            expect(wrapper.find('.vault-picker-stub').exists()).toBe(true);
            expect(wrapper.find('.bottom-nav-stub').exists()).toBe(false);
            wrapper.unmount();
        });

        it('swaps to the main screen once one is chosen', async () => {
            const wrapper = await mountWithVault();

            expect(wrapper.find('.vault-picker-stub').exists()).toBe(false);
            expect(wrapper.find('.bottom-nav-stub').exists()).toBe(true);
            wrapper.unmount();
        });

        it('reports the vault theme and language so the shell can apply them', async () => {
            const wrapper = await mountWithVault();

            expect(wrapper.emitted('theme-changed')?.at(-1)).toEqual(['light']);
            expect(wrapper.emitted('language-changed')?.at(-1)).toEqual(['fr']);
            wrapper.unmount();
        });

        it('loads the meditation history for the calendar', async () => {
            const wrapper = await mountWithVault();

            expect(mockGetMeditations).toHaveBeenCalled();
            wrapper.unmount();
        });

        it('stays on the main screen with an empty history when the read fails', async () => {
            mockGetMeditations.mockRejectedValue(new Error('unreadable'));
            const wrapper = await mountWithVault();

            expect(wrapper.find('.bottom-nav-stub').exists()).toBe(true);
            wrapper.unmount();
        });

        it('opens a remembered vault without asking', async () => {
            mockGetVaultPath.mockResolvedValue('/remembered');
            const wrapper = mountHome();
            await settle();
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.vault-picker-stub').exists()).toBe(false);
            expect(mockGetSettings).toHaveBeenCalled();
            wrapper.unmount();
        });

        it('falls back to the picker and says so when the vault cannot be resolved', async () => {
            mockGetVaultPath.mockRejectedValue(new Error('unreadable state'));
            const wrapper = mountHome();
            await settle();
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.vault-picker-stub').exists()).toBe(true);
            expect(mockLogError).toHaveBeenCalledWith('Failed to resolve the vault', expect.any(Error));
            expect(shown()).toEqual([i18n.global.t('errors.open_vault_failed')]);
            wrapper.unmount();
        });
    });

    describe('closing the vault', () => {
        it('returns to the picker', async () => {
            const wrapper = await mountWithVault();

            wrapper.findComponent(BottomNav).vm.$emit('close-vault');
            await settle();
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.vault-picker-stub').exists()).toBe(true);
            wrapper.unmount();
        });

        it('keeps the vault open and says so when closing fails', async () => {
            mockCloseVault.mockRejectedValue(new Error('offline'));
            const wrapper = await mountWithVault();

            wrapper.findComponent(BottomNav).vm.$emit('close-vault');
            await settle();
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.bottom-nav-stub').exists()).toBe(true);
            expect(mockLogError).toHaveBeenCalledWith('Failed to close vault', expect.any(Error));
            expect(shown()).toEqual([i18n.global.t('errors.close_vault_failed')]);
            wrapper.unmount();
        });
    });

    describe('sections', () => {
        async function open(wrapper: Awaited<ReturnType<typeof mountWithVault>>, event: string) {
            wrapper.findComponent(BottomNav).vm.$emit(event);
            await wrapper.vm.$nextTick();
        }

        it.each([
            ['toggle-journal', '.emotion-tracker-stub'],
            ['toggle-calendar', '.calendar-stub'],
            ['toggle-philosophy', '.philosophy-stub'],
            ['toggle-settings', '.settings-stub'],
        ])('%s opens %s', async (event, selector) => {
            const wrapper = await mountWithVault();

            await open(wrapper, event);

            expect(wrapper.find(selector).exists()).toBe(true);
            wrapper.unmount();
        });

        it('closes the section it was showing when a different one is opened', async () => {
            const wrapper = await mountWithVault();

            await open(wrapper, 'toggle-journal');
            await open(wrapper, 'toggle-calendar');

            expect(wrapper.find('.emotion-tracker-stub').exists()).toBe(false);
            expect(wrapper.find('.calendar-stub').exists()).toBe(true);
            wrapper.unmount();
        });

        it('toggles the open section shut when its own button is pressed again', async () => {
            const wrapper = await mountWithVault();

            await open(wrapper, 'toggle-journal');
            await open(wrapper, 'toggle-journal');

            expect(wrapper.find('.emotion-tracker-stub').exists()).toBe(false);
            wrapper.unmount();
        });

        it('refreshes the history when the calendar is opened, so a new session shows', async () => {
            const wrapper = await mountWithVault();
            vi.clearAllMocks();

            await open(wrapper, 'toggle-calendar');
            await settle();

            expect(mockGetMeditations).toHaveBeenCalled();
            wrapper.unmount();
        });

        it('closes the bell panel when a section takes over the screen', async () => {
            const wrapper = await mountWithVault();
            showBellConfig.value = true;
            await wrapper.vm.$nextTick();

            await open(wrapper, 'toggle-settings');

            expect(showBellConfig.value).toBe(false);
            wrapper.unmount();
        });

        it('hides the centre phrase while a section is open', async () => {
            const wrapper = await mountWithVault();
            expect(wrapper.find('.zen-center').exists()).toBe(true);

            await open(wrapper, 'toggle-journal');

            expect(wrapper.find('.zen-center').exists()).toBe(false);
            wrapper.unmount();
        });

        it('passes theme and language choices from settings up to the shell', async () => {
            const wrapper = await mountWithVault();

            await open(wrapper, 'toggle-settings');
            wrapper.findComponent(SettingsPopup).vm.$emit('theme-change', 'dark');
            wrapper.findComponent(SettingsPopup).vm.$emit('language-change', 'ja');

            expect(wrapper.emitted('theme-change')).toEqual([['dark']]);
            expect(wrapper.emitted('language-change')).toEqual([['ja']]);
            wrapper.unmount();
        });
    });

    describe('the meditation control bar', () => {
        it('offers the four preset durations and hands the chosen one to the session', async () => {
            const wrapper = await mountWithVault();

            const presets = wrapper.findAll('.duration-btn:not(.custom-btn):not(.bell-config-btn)');
            expect(presets.map((preset) => preset.text())).toEqual(['5', '10', '15', '30']);

            await nth(presets, 2).trigger('click');

            expect(mockSelectPresetDuration).toHaveBeenCalledWith(15);
            wrapper.unmount();
        });

        it('starts the session with the number of animations to choose from', async () => {
            const wrapper = await mountWithVault();

            await wrapper.find('.start-meditation-btn').trigger('click');

            expect(mockStartMeditation).toHaveBeenCalledWith(5);
            wrapper.unmount();
        });

        it('swaps the control bar for the overlay once a session is running', async () => {
            const wrapper = await mountWithVault();

            meditationActive.value = true;
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.overlay-stub').exists()).toBe(true);
            expect(wrapper.find('.meditation-control-bar').exists()).toBe(false);
            expect(wrapper.find('.bottom-nav-stub').exists()).toBe(false);
            wrapper.unmount();
        });

        it('tells the shell when a session starts and stops, so the chrome can react', async () => {
            const wrapper = await mountWithVault();

            meditationActive.value = true;
            await wrapper.vm.$nextTick();
            meditationActive.value = false;
            await wrapper.vm.$nextTick();

            expect(wrapper.emitted('meditation-active')).toEqual([[true], [false]]);
            wrapper.unmount();
        });

        it('opens the custom duration field on request', async () => {
            const wrapper = await mountWithVault();

            await wrapper.find('.custom-btn').trigger('click');

            expect(mockEnableCustomDuration).toHaveBeenCalled();
            wrapper.unmount();
        });
    });

    describe('the bell panel', () => {
        it('stays shut until the bell button is pressed', async () => {
            const wrapper = await mountWithVault();

            expect(wrapper.find('.config-panel').exists()).toBe(false);
            wrapper.unmount();
        });

        it('turns bells on at the chosen interval and closes behind the choice', async () => {
            const wrapper = await mountWithVault();
            showBellConfig.value = true;
            await wrapper.vm.$nextTick();

            const options = wrapper.findAll('.config-panel-options .config-option-btn');
            expect(options).toHaveLength(5);

            await nth(options, 3).trigger('click');

            expect(bellEnabled.value).toBe(true);
            expect(showBellConfig.value).toBe(false);
            wrapper.unmount();
        });

        it('turns bells off from the "none" option', async () => {
            const wrapper = await mountWithVault();
            bellEnabled.value = true;
            showBellConfig.value = true;
            await wrapper.vm.$nextTick();

            await nth(wrapper.findAll('.config-panel-options .config-option-btn'), 0).trigger('click');

            expect(bellEnabled.value).toBe(false);
            expect(showBellConfig.value).toBe(false);
            wrapper.unmount();
        });

        it('offers the four bell sounds only once bells are on', async () => {
            const wrapper = await mountWithVault();
            showBellConfig.value = true;
            await wrapper.vm.$nextTick();
            expect(wrapper.find('.bell-sound-section').exists()).toBe(false);

            bellEnabled.value = true;
            await wrapper.vm.$nextTick();

            const sounds = wrapper.findAll('.bell-sound-options-inline button');
            expect(sounds).toHaveLength(4);
            await nth(sounds, 1).trigger('click');
            expect(mockSelectBellSound).toHaveBeenCalledWith('2');
            wrapper.unmount();
        });
    });

    describe('session notes', () => {
        it('picks up a session the app lost while it was in the background', async () => {
            const wrapper = await mountWithVault();
            expect(mockRestoreSession).toHaveBeenCalledOnce();
            wrapper.unmount();
        });

        it('appears only after a session finishes', async () => {
            const wrapper = await mountWithVault();
            expect(wrapper.find('.session-notes-stub').exists()).toBe(false);

            showNotes.value = true;
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.session-notes-stub').exists()).toBe(true);
            wrapper.unmount();
        });

        it('records the session with its note, in whole minutes', async () => {
            const wrapper = await mountWithVault();
            showNotes.value = true;
            await wrapper.vm.$nextTick();

            wrapper.findComponent(SessionNotes).vm.$emit('save', 'settled');
            await settle();

            // Filed under when the session ended, which may be long before the notes are written
            expect(mockCreateMeditation).toHaveBeenCalledWith('2026-10-17T22:30:00.000Z', 15, 'settled');
            expect(showNotes.value).toBe(false);
            wrapper.unmount();
        });

        it('still records the session when the note is skipped', async () => {
            const wrapper = await mountWithVault();
            showNotes.value = true;
            await wrapper.vm.$nextTick();

            wrapper.findComponent(SessionNotes).vm.$emit('skip');
            await settle();

            expect(mockCreateMeditation).toHaveBeenCalledWith(expect.any(String), 15, '');
            wrapper.unmount();
        });

        it('keeps the panel open and says so when the write fails, so the note is not lost', async () => {
            mockCreateMeditation.mockRejectedValue(new Error('disk full'));
            const wrapper = await mountWithVault();
            showNotes.value = true;
            await wrapper.vm.$nextTick();

            wrapper.findComponent(SessionNotes).vm.$emit('save', 'settled');
            await settle();
            await wrapper.vm.$nextTick();

            expect(wrapper.find('.session-notes-stub').exists()).toBe(true);
            expect(shown()).toEqual([i18n.global.t('errors.save_meditation_failed')]);
            wrapper.unmount();
        });
    });

    it('releases the session timers when the screen goes away', async () => {
        const wrapper = await mountWithVault();

        wrapper.unmount();

        expect(mockCleanup).toHaveBeenCalled();
    });
});
