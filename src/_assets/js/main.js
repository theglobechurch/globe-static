import Alpine from 'alpinejs';
import coreNav from './alpine/navigation.js';
import templateDialog from './alpine/templateDialog.js';
import { bannerImageCrossFade } from './bannerImage.js';
import './globeAudio.js';

window.Alpine = Alpine;
Alpine.data('coreNav', coreNav);
Alpine.data('templateDialog', templateDialog);
Alpine.start();

bannerImageCrossFade();
