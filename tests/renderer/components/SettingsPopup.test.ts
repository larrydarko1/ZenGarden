import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from 'vitest';

import SettingsPopup from '@/renderer/components/SettingsPopup.vue';
import { useNotifications } from '@/renderer/composables/ui/useNotifications';
import { i18n } from '@/renderer/i18n';
import type * as Store from '@/renderer/store';
import { mountWithI18n, nth } from '@test-utils';

vi.mock('@/renderer/utils/logger', () => ({
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

const mockCanChooseVault = vi.fn<typeof Store.vaultIsPickable>();
const mockChooseVault = vi.fn<typeof Store.chooseVault>();
const mockGetVaultPath = vi.fn<typeof Store.findVaultPath>();

vi.mock('@/renderer/store', () => ({
    vaultIsPickable: () => mockCanChooseVault(),
    chooseVault: () => mockChooseVault(),
    findVaultPath: () => mockGetVaultPath(),
}));

const { notifications, dismiss } = useNotifications();
const shown = (): string[] => notifications.value.map((notification) => notification.message);

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const mountSettings = (theme: 'light' | 'dark' = 'dark') => mountWithI18n(SettingsPopup, { props: { theme } });

async function mountReady(theme: 'light' | 'dark' = 'dark') {
    const wrapper = mountSettings(theme);
    await settle();
    await wrapper.vm.$nextTick();
    return wrapper;
}

// jsdom's location.reload is read-only, so the whole location is swapped for one that only reloads.
function stubReload(): Mock<() => void> {
    const reload = vi.fn<() => void>();
    vi.stubGlobal('location', { reload });
    return reload;
}

beforeEach(() => {
    vi.clearAllMocks();
    for (const notification of [...notifications.value]) dismiss(notification.id);
    mockCanChooseVault.mockResolvedValue(true);
    mockGetVaultPath.mockResolvedValue('/home/monk/journal');
    mockChooseVault.mockResolvedValue('/home/monk/other');
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('SettingsPopup', () => {
    it('offers both themes', () => {
        const wrapper = mountSettings();

        expect(wrapper.findAll('.theme-option')).toHaveLength(2);
        wrapper.unmount();
    });

    it('offers every language the app ships', () => {
        const wrapper = mountSettings();

        const names = wrapper.findAll('.language-option').map((option) => option.text());
        expect(names).toEqual(['English', 'Español', 'Italiano', 'Français', 'Deutsch', 'Português', '中文', '日本語']);
        wrapper.unmount();
    });

    it('highlights the theme it is given, not a hardcoded default', () => {
        const wrapper = mountSettings('light');

        expect(nth(wrapper.findAll('.theme-option'), 1).classes()).toContain('active');
        expect(nth(wrapper.findAll('.theme-option'), 0).classes()).not.toContain('active');
        wrapper.unmount();
    });

    it('highlights dark when that is the active theme', () => {
        const wrapper = mountSettings('dark');

        expect(nth(wrapper.findAll('.theme-option'), 0).classes()).toContain('active');
        expect(nth(wrapper.findAll('.theme-option'), 1).classes()).not.toContain('active');
        wrapper.unmount();
    });

    it('emits theme-change, and the highlight follows once the parent applies it', async () => {
        const wrapper = mountSettings('dark');

        await nth(wrapper.findAll('.theme-option'), 1).trigger('click');

        expect(wrapper.emitted('theme-change')).toEqual([['light']]);

        await wrapper.setProps({ theme: 'light' });

        expect(nth(wrapper.findAll('.theme-option'), 1).classes()).toContain('active');
        expect(nth(wrapper.findAll('.theme-option'), 0).classes()).not.toContain('active');
        wrapper.unmount();
    });

    it('emits language-change with the code, not the display name', async () => {
        const wrapper = mountSettings();

        await nth(wrapper.findAll('.language-option'), 3).trigger('click');

        expect(wrapper.emitted('language-change')).toEqual([['fr']]);
        wrapper.unmount();
    });

    it('marks the active language so the current one is visible at a glance', async () => {
        const wrapper = mountSettings();

        await nth(wrapper.findAll('.language-option'), 2).trigger('click');

        const active = wrapper.findAll('.language-option').filter((option) => option.classes().includes('active'));
        expect(active.map((option) => option.text())).toEqual(['Italiano']);
        wrapper.unmount();
    });

    it('shows where the vault is', async () => {
        const wrapper = await mountReady();

        expect(wrapper.find('.vault-path').text()).toBe('/home/monk/journal');
        wrapper.unmount();
    });

    it('reloads after switching to another vault', async () => {
        const reload = stubReload();
        const wrapper = await mountReady();

        await wrapper.find('.vault-switch').trigger('click');
        await settle();

        expect(reload).toHaveBeenCalled();
        wrapper.unmount();
    });

    it('stays put when the picker is cancelled', async () => {
        const reload = stubReload();
        mockChooseVault.mockResolvedValue(null);
        const wrapper = await mountReady();

        await wrapper.find('.vault-switch').trigger('click');
        await settle();

        expect(reload).not.toHaveBeenCalled();
        wrapper.unmount();
    });

    it('stays put and says so when switching fails', async () => {
        const reload = stubReload();
        mockChooseVault.mockRejectedValue(new Error('unreadable'));
        const wrapper = await mountReady();

        await wrapper.find('.vault-switch').trigger('click');
        await settle();

        expect(reload).not.toHaveBeenCalled();
        expect(shown()).toEqual([i18n.global.t('errors.switch_vault_failed')]);
        wrapper.unmount();
    });

    it('explains the fixed location instead of offering a picker', async () => {
        mockCanChooseVault.mockResolvedValue(false);
        const wrapper = await mountReady();

        expect(wrapper.find('.vault-switch').exists()).toBe(false);
        expect(wrapper.find('.vault-note').exists()).toBe(true);
        wrapper.unmount();
    });
});
