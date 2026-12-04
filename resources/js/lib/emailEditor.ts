import tinymce from 'tinymce';
import 'tinymce/icons/default';
import 'tinymce/models/dom';
import 'tinymce/themes/silver';
import 'tinymce/plugins/advlist';
import 'tinymce/plugins/autolink';
import 'tinymce/plugins/code';
import 'tinymce/plugins/fullscreen';
import 'tinymce/plugins/image';
import 'tinymce/plugins/link';
import 'tinymce/plugins/lists';
import 'tinymce/plugins/media';
import 'tinymce/plugins/table';
import 'tinymce/skins/ui/oxide/skin.css';
import contentUi from 'tinymce/skins/ui/oxide/content.css?inline';
import content from 'tinymce/skins/content/default/content.css?inline';

export function startEmailEditor(target: HTMLTextAreaElement, onChange: (html: string) => void) {
    return tinymce.init({
        target,
        license_key: 'gpl',
        height: 560,
        menubar: false,
        skin: false,
        content_css: false,
        content_style: `${contentUi}\n${content}\nbody { font: 14px/1.6 system-ui, sans-serif; padding: 16px; }`,
        plugins: 'advlist autolink code fullscreen image link lists media table',
        toolbar:
            'undo redo | blocks fontsize | bold italic forecolor backcolor | alignleft aligncenter alignright bullist numlist | link image media table | removeformat code fullscreen',
        branding: false,
        promotion: false,
        convert_urls: false,
        setup(editor) {
            editor.on('change input undo redo', () => onChange(editor.getContent()));
        },
    });
}
