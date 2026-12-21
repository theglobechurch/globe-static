import Alpine from 'alpinejs';
import coreNav from './alpine/navigation.js';
import eventDialog from './alpine/eventDialog.js';
import { bannerImageCrossFade } from './bannerImage.js';

window.Alpine = Alpine;
Alpine.data('coreNav', coreNav);
Alpine.data('eventDialog', eventDialog);
Alpine.start();

bannerImageCrossFade();
