<?php namespace ProcessWire;

/**
 * Floating Page Save
 *
 * Adds a viewport Save shortcut to the page editor when there is room beside the form.
 */
class FloatingPageSave extends WireData implements Module, ConfigurableModule {

    const POSITIONS = ['top', 'middle', 'bottom'];
    const SIDES = ['right', 'left'];
    const PAGE_EDITOR = [
        'form' => '#ProcessPageEdit',
        'buttons' => ['#submit_save_unpublished', '#submit_save', '#submit_publish'],
    ];
    const SETUP_EDITORS = [
        'ProcessTemplate::executeEdit' => [
            'form' => '#ProcessTemplateEdit',
            'buttons' => ['button[type="submit"].pw-head-button', '#Inputfield_submit'],
        ],
        'ProcessField::executeEdit' => [
            'form' => '#ProcessFieldEdit',
            'buttons' => ['#Inputfield_submit_save_field', 'button[name="submit_save_field"]', 'button[type="submit"].pw-head-button'],
        ],
        'ProcessModule::executeEdit' => [
            'form' => '#ModuleEditForm, #ModuleEditRawForm',
            'buttons' => [
                '#Inputfield_submit_save_module',
                'button[name="submit_save_module"]',
                'button[name="submit_save_module_config_json"]',
                'button[type="submit"].pw-head-button',
            ],
        ],
        'ProcessLanguageTranslator::executeEdit' => [
            'form' => 'form.InputfieldForm',
            'buttons' => ['#save_translations', 'button[type="submit"].pw-head-button'],
        ],
    ];

    /** @var bool */
    private $attached = false;

    public static function getModuleInfo(): array {
        return [
            'title' => 'Floating Page Save',
            'summary' => 'Shows a Save shortcut beside the page editor when space permits.',
            'author' => 'Daniel Zilli',
            'href' => 'https://github.com/dlzi/floatingpagesave',
            'version' => 109,
            'autoload' => 'template=admin',
            'singular' => true,
            'requires' => 'ProcessWire>=3.0.0, PHP>=7.4',
            'icon' => 'save',
        ];
    }

    public function getModuleConfigInputfields(InputfieldWrapper $inputfields): void {
        $modules = $this->wire()->modules;
        $settings = $this->settings();

        $position = $modules->get('InputfieldSelect');
        $position->name = 'vertical_position';
        $position->label = $this->_('Vertical position');
        $position->required = true;
        $position->requiredAttr = false;
        foreach (['top' => $this->_('Top'), 'middle' => $this->_('Middle'), 'bottom' => $this->_('Bottom')] as $value => $label) {
            $position->addOption($value, $label);
        }
        $position->value = $settings['vertical_position'];
        $inputfields->add($position);

        $side = $modules->get('InputfieldSelect');
        $side->name = 'side';
        $side->label = $this->_('Side');
        $side->required = true;
        $side->requiredAttr = false;
        foreach (['right' => $this->_('Right'), 'left' => $this->_('Left')] as $value => $label) {
            $side->addOption($value, $label);
        }
        $side->value = $settings['side'];
        $inputfields->add($side);

        $setup = $modules->get('InputfieldCheckbox');
        $setup->name = 'include_setup_editors';
        $setup->label = $this->_('Setup & module editors');
        $setup->checkboxLabel = $this->_('Also show on template, field, module, and language translation edit screens');
        $setup->description = $this->_('Page editors (including users, roles, permissions, and languages) are always enabled.');
        $setup->attr('checked', $settings['include_setup_editors'] ? 'checked' : '');
        $inputfields->add($setup);
    }

    public function ready(): void {
        $settings = $this->settings();

        $this->addHookAfter('ProcessPageEdit::execute', function () use ($settings): void {
            $this->attach($settings, self::PAGE_EDITOR);
        });

        if (!$settings['include_setup_editors']) return;

        foreach (self::SETUP_EDITORS as $hook => $target) {
            $this->addHookAfter($hook, function () use ($settings, $target): void {
                $this->attach($settings, $target);
            });
        }
    }

    /**
     * Attaches the floating Save script and config for the active edit screen.
     */
    private function attach(array $settings, array $target): void {
        if ($this->attached) return;

        $wire = $this->wire();
        if ($wire->config->ajax || $wire->input->get('modal')) return;

        $this->attached = true;
        $wire->config->js('FloatingPageSave', [
            'position' => $settings['vertical_position'],
            'side' => $settings['side'],
            'menuLabel' => $this->_('%s options'),
            'form' => $target['form'],
            'buttons' => $target['buttons'],
        ]);
        $wire->config->scripts->add(
            $wire->config->urls->get('FloatingPageSave') . 'FloatingPageSave.js?v=' . $this->version()
        );
    }

    /**
     * Returns saved settings, falling back to defaults for missing or invalid values.
     */
    private function settings(): array {
        $position = $this->get('vertical_position');
        $side = $this->get('side');
        $includeSetup = $this->get('include_setup_editors');

        return [
            'vertical_position' => in_array($position, self::POSITIONS, true) ? $position : 'middle',
            'side' => in_array($side, self::SIDES, true) ? $side : 'right',
            'include_setup_editors' => $includeSetup === null ? true : (bool) $includeSetup,
        ];
    }

    /**
     * The version comes from getModuleInfo() so it is defined in one place only.
     */
    private function version(): int {
        return (int) self::getModuleInfo()['version'];
    }
}
