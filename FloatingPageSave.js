(function () {
    'use strict';

    // Admin chrome and interactive controls that the floating button must not cover.
    var CONTROL_SELECTOR = '#pw-masthead, #pw-masthead-mobile, .pw-masthead, #pw-admin-side, #sidebar, #pw-footer, .pw-footer, #pw-content-head-buttons, #head_button, #offcanvas-toggle, .ui-dialog, .uk-offcanvas, .uk-modal.uk-open, a, button, input, select, textarea, [role="button"]';
    // Only show when the page (or scroll container) overflows the viewport by more than 5%.
    var MIN_SCROLL_RATIO = 1.05;

    // Removes IDs from copied descendants so every ID stays unique on the page.
    function stripDescendantIds(root) {
        var nodes = root.querySelectorAll('[id]');
        for (var i = 0; i < nodes.length; i++) nodes[i].removeAttribute('id');
    }

    // Copies a native control's markup, without its IDs.
    function copyContent(from, to) {
        to.textContent = '';
        for (var i = 0; i < from.childNodes.length; i++) {
            to.appendChild(from.childNodes[i].cloneNode(true));
        }
        stripDescendantIds(to);
    }

    function intersects(a, b) {
        return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
    }

    function start() {
        var config = (window.ProcessWire && ProcessWire.config.FloatingPageSave) || {};
        var formSelector = typeof config.form === 'string' && config.form ? config.form : '#ProcessPageEdit';
        var buttonSelectors = Array.isArray(config.buttons) && config.buttons.length ?
            config.buttons : ['#submit_save_unpublished', '#submit_save', '#submit_publish'];
        var content = document.querySelector('#content > .pw-container') || document.getElementById('content');
        var form = content && content.querySelector(formSelector);
        if (!form || !content || document.body.classList.contains('modal')) return;

        var side = config.side === 'left' ? 'left' : 'right';
        var position = ['top', 'middle', 'bottom'].indexOf(config.position) >= 0 ? config.position : 'middle';
        var source = null;
        for (var s = 0; s < buttonSelectors.length; s++) {
            source = form.querySelector(buttonSelectors[s]);
            if (source) break;
        }
        if (!source) return;

        // Copy the native controls, while keeping all submissions on the original form.
        var wrapper = document.createElement('span');
        wrapper.className = 'pw-button-dropdown-wrap';
        wrapper.style.cssText = 'position:fixed;z-index:100;visibility:hidden;white-space:nowrap;';

        var button = document.createElement('button');
        button.id = 'FloatingPageSaveButton';
        button.type = 'button';
        button.className = source.className;
        button.title = source.title;
        if (source.hasAttribute('aria-label')) button.setAttribute('aria-label', source.getAttribute('aria-label'));
        button.classList.remove('pw-head-button', 'pw-button-dropdown-required');
        copyContent(source, button);
        button.disabled = source.disabled;
        wrapper.appendChild(button);

        var nativeToggle = source.nextElementSibling;
        var nativeMenu = nativeToggle && nativeToggle.nextElementSibling;
        var toggle = null;
        var menu = null;
        var menuLimit = -1;
        var controlCache = null;
        var lastLeft = null;
        var lastTop = null;

        function toggleMenuLabel() {
            var label = source.textContent.trim();
            var menuLabel = typeof config.menuLabel === 'string' && config.menuLabel
                ? config.menuLabel.replace('%s', label).trim()
                : label;
            return nativeToggle.getAttribute('aria-label') || menuLabel;
        }

        if (nativeToggle && nativeToggle.classList.contains('pw-button-dropdown-toggle') &&
            nativeMenu && nativeMenu.classList.contains('pw-button-dropdown')) {
            toggle = document.createElement('button');
            toggle.id = 'FloatingPageSaveToggle';
            toggle.type = 'button';
            toggle.className = nativeToggle.className;
            toggle.classList.remove('pw-head-button', 'pw-dropdown-init', 'pw-dropdown-toggle', 'pw-dropdown-toggle-click');
            toggle.setAttribute('aria-label', toggleMenuLabel());
            toggle.setAttribute('aria-haspopup', 'menu');
            toggle.setAttribute('aria-expanded', 'false');
            copyContent(nativeToggle, toggle);
            toggle.disabled = !!nativeToggle.disabled;
            wrapper.appendChild(toggle);

            menu = nativeMenu.cloneNode(true);
            stripDescendantIds(menu);
            menu.id = 'FloatingPageSaveMenu';
            menu.removeAttribute('data-pw-dropdown-input');
            menu.classList.remove('pw-dropdown-ready');
            for (var c = menu.classList.length - 1; c >= 0; c--) {
                if (/^pw-button-dropdown-\d+$/.test(menu.classList[c])) {
                    menu.classList.remove(menu.classList[c]);
                }
            }
            menu.style.position = 'fixed';
            menu.style.display = 'none';
            menu.style.zIndex = '200';
            // The theme's 200px minimum can exceed the gutter for a short menu.
            // Allow its action labels to wrap when that happens.
            menu.style.minWidth = '0';
            menu.style.boxSizing = 'border-box';
            var menuItems = menu.querySelectorAll('li');
            var menuLinks = menu.querySelectorAll('a');
            for (var j = 0; j < menuItems.length; j++) menuItems[j].style.minWidth = '0';
            for (var k = 0; k < menuLinks.length; k++) {
                menuLinks[k].style.whiteSpace = 'normal';
                menuLinks[k].style.overflowWrap = 'anywhere';
            }
            toggle.setAttribute('aria-controls', menu.id);

            var nativeItems = nativeMenu.querySelectorAll('a');
            var copiedItems = menu.querySelectorAll('a');
            for (var i = 0; i < copiedItems.length; i++) {
                (function (copied, original) {
                    // If the menus differ in length, hide the extra copy rather than failing on click.
                    if (!original) {
                        (copied.closest('li') || copied).style.display = 'none';
                        return;
                    }
                    copied.addEventListener('click', function (event) {
                        event.preventDefault();
                        hideMenu();
                        if (!source.disabled && source.getClientRects().length) original.click();
                    });
                }(copiedItems[i], nativeItems[i]));
            }
            document.body.appendChild(menu);
        }
        document.body.appendChild(wrapper);

        // Keep the copies in step with the native controls when ProcessWire changes their label or state.
        function sync(copyChildren) {
            if (copyChildren) copyContent(source, button);
            button.disabled = source.disabled;
            button.title = source.title;
            if (source.hasAttribute('aria-label')) button.setAttribute('aria-label', source.getAttribute('aria-label'));
            else button.removeAttribute('aria-label');
            if (toggle) {
                if (copyChildren) copyContent(nativeToggle, toggle);
                toggle.disabled = !!nativeToggle.disabled;
                toggle.setAttribute('aria-label', toggleMenuLabel());
            }
        }

        if (toggle) {
            toggle.addEventListener('click', function () {
                if (menu.style.display === 'block') hideMenu();
                else showMenu();
            });
            document.addEventListener('pointerdown', function (event) {
                if (!wrapper.contains(event.target) && !menu.contains(event.target)) hideMenu();
            });
            document.addEventListener('focusin', function (event) {
                if (!wrapper.contains(event.target) && !menu.contains(event.target)) hideMenu();
            });
            document.addEventListener('keydown', function (event) {
                if (event.key === 'Escape' && menu.style.display === 'block') {
                    hideMenu();
                    toggle.focus();
                }
            });
        }

        button.addEventListener('click', function () {
            if (!source.disabled && source.getClientRects().length) source.click();
        });

        // Cached and pre-filtered outside content so scroll-driven placement does not scan the whole form every frame.
        // The cache is cleared on resize, tab changes and template changes.
        function controls() {
            if (!controlCache) {
                var all = document.querySelectorAll(CONTROL_SELECTOR);
                controlCache = [];
                for (var i = 0; i < all.length; i++) {
                    var control = all[i];
                    if (wrapper.contains(control) || control === menu || (menu && menu.contains(control)) || content.contains(control)) continue;
                    controlCache.push(control);
                }
            }
            return controlCache;
        }

        function available(rect) {
            var list = controls();
            for (var i = 0; i < list.length; i++) {
                var control = list[i];
                if (!control.isConnected) continue;
                var bounds = control.getBoundingClientRect();
                if (bounds.width > 0 && bounds.height > 0 && intersects(rect, bounds)) return false;
            }
            var xs = [rect.left + 2, (rect.left + rect.right) / 2, rect.right - 2];
            var ys = [rect.top + 2, (rect.top + rect.bottom) / 2, rect.bottom - 2];
            for (var x = 0; x < xs.length; x++) {
                for (var y = 0; y < ys.length; y++) {
                    var hit = document.elementFromPoint(xs[x], ys[y]);
                    if (hit && hit !== menu && !(menu && menu.contains(hit)) &&
                        hit.closest('a, button, input, select, textarea, [role="button"], nav, header, footer, .ui-dialog, .uk-modal.uk-open')) return false;
                }
            }
            return true;
        }

        function hideMenu() {
            if (!menu || menu.style.display === 'none') return;
            menu.style.display = 'none';
            toggle.setAttribute('aria-expanded', 'false');
        }

        function showMenu() {
            if (wrapper.style.visibility !== 'visible') return;
            if (window.jQuery && window.jQuery.fn.menu && !menu.classList.contains('ui-menu')) {
                window.jQuery(menu).menu();
            }
            menu.style.visibility = 'hidden';
            menu.style.display = 'block';
            var rect = menu.getBoundingClientRect();
            var edge = content.getBoundingClientRect();
            var minLeft = side === 'right' ? edge.right + 16 : 16;
            var maxRight = side === 'right' ? document.documentElement.clientWidth - 16 : edge.left - 16;
            var maxTop = document.documentElement.clientHeight - rect.height - 16;
            if (rect.width > maxRight - minLeft || maxTop < 16) {
                hideMenu();
                return;
            }
            var buttonRect = wrapper.getBoundingClientRect();
            var wantedLeft = side === 'right' ? buttonRect.right - rect.width : buttonRect.left;
            var left = Math.max(minLeft, Math.min(maxRight - rect.width, wantedLeft));
            var wantedTop = buttonRect.bottom + 1;
            if (wantedTop > maxTop) wantedTop = buttonRect.top - rect.height - 1;
            var top = Math.max(16, Math.min(maxTop, wantedTop));
            menu.style.left = left + 'px';
            menu.style.top = top + 'px';
            if (!available({ left: left, right: left + rect.width, top: top, bottom: top + rect.height })) {
                hideMenu();
                return;
            }
            menu.style.visibility = '';
            toggle.setAttribute('aria-expanded', 'true');
        }

        function isScrollable() {
            var root = document.scrollingElement || document.documentElement;
            if (root && root.clientHeight > 0 && root.scrollHeight > root.clientHeight * MIN_SCROLL_RATIO) {
                return true;
            }
            var node = form.parentElement;
            while (node && node !== root && node !== document.documentElement) {
                if (node.clientHeight > 0 && node.scrollHeight > node.clientHeight * MIN_SCROLL_RATIO) {
                    var overflowY = window.getComputedStyle(node).overflowY;
                    if (overflowY === 'auto' || overflowY === 'scroll') return true;
                }
                node = node.parentElement;
            }
            return false;
        }

        function hide() {
            hideMenu();
            wrapper.style.visibility = 'hidden';
            lastLeft = null;
            lastTop = null;
        }

        function place() {
            wrapper.style.visibility = 'hidden';
            if (!source.isConnected || source.disabled || !source.getClientRects().length) {
                hide();
                return;
            }
            if (!isScrollable()) {
                hide();
                return;
            }

            if (toggle) {
                var showToggle = nativeToggle.getClientRects().length > 0;
                toggle.style.display = showToggle ? '' : 'none';
                button.classList.toggle('pw-button-dropdown-main', showToggle);
            }

            var width = document.documentElement.clientWidth;
            var height = document.documentElement.clientHeight;
            var contentRect = content.getBoundingClientRect();
            var formRect = form.getBoundingClientRect();
            var buttonWidth = wrapper.offsetWidth;
            var buttonHeight = wrapper.offsetHeight;
            var gapStart = side === 'right' ? contentRect.right : 0;
            var gapEnd = side === 'right' ? width : contentRect.left;
            var gap = gapEnd - gapStart;
            if (!buttonWidth || !buttonHeight || gap < buttonWidth + 32) {
                hide();
                return;
            }
            var visibleTop = Math.max(16, formRect.top);
            var visibleBottom = Math.min(height - 16, formRect.bottom);
            if (visibleBottom - visibleTop < buttonHeight + 32) {
                hide();
                return;
            }
            if (menu) {
                var limit = Math.floor(gap - 32);
                if (limit !== menuLimit) {
                    menu.style.maxWidth = limit + 'px';
                    menuLimit = limit;
                }
            }

            var left = gapStart + (gap - buttonWidth) / 2;
            var top = position === 'top' ? visibleTop + 16 :
                position === 'bottom' ? visibleBottom - buttonHeight - 16 :
                    (visibleTop + visibleBottom - buttonHeight) / 2;
            var rect = { left: left, right: left + buttonWidth, top: top, bottom: top + buttonHeight };
            if (!available(rect)) {
                hide();
                return;
            }

            if (lastLeft !== null && (Math.abs(left - lastLeft) > 2 || Math.abs(top - lastTop) > 2)) {
                hideMenu();
            }
            if (!menu || menu.style.display !== 'block') {
                lastLeft = left;
                lastTop = top;
            }

            wrapper.style.left = left + 'px';
            wrapper.style.top = top + 'px';
            wrapper.style.visibility = 'visible';
        }

        var pending = false;
        function schedule() {
            if (pending) return;
            pending = true;
            requestAnimationFrame(function () { pending = false; place(); });
        }

        window.addEventListener('resize', function () {
            hideMenu();
            menuLimit = -1;
            controlCache = null;
            schedule();
        });
        // Capture scroll events from ancestor/page scroll containers, ignoring inner form scrollboxes.
        document.addEventListener('scroll', function (event) {
            var target = event.target;
            if (target !== document && target !== form && target instanceof Node && form.contains(target)) return;
            schedule();
        }, { passive: true, capture: true });
        if (window.jQuery) {
            window.jQuery(document).on('wiretabclick', function () {
                controlCache = null;
                schedule();
            });
        }
        var template = document.getElementById('template');
        if (template) {
            template.addEventListener('change', function () {
                controlCache = null;
                schedule();
            });
        }

        if (window.MutationObserver) {
            var mutations = new MutationObserver(function (records) {
                var copyChildren = false;
                for (var r = 0; r < records.length; r++) {
                    if (records[r].type !== 'attributes') {
                        copyChildren = true;
                        break;
                    }
                }
                sync(copyChildren);
                schedule();
            });
            var observed = toggle ? [source, nativeToggle] : [source];
            for (var o = 0; o < observed.length; o++) {
                mutations.observe(observed[o], {
                    attributes: true,
                    attributeFilter: ['disabled', 'style', 'title', 'aria-label'],
                    characterData: true,
                    childList: true,
                    subtree: true
                });
            }
        }
        if (window.ResizeObserver) {
            var observer = new ResizeObserver(schedule);
            observer.observe(document.body);
            observer.observe(content);
            observer.observe(wrapper);
        }
        schedule();
    }

    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
    else start();
}());
