/**
 * ComMarilia - Motor de Web Stories e Cards
 * Versão: 2.0 (Event Delegation e UI Desacoplada)
 */

(function() {
    // ==========================================
    // 1. ESTADO GLOBAL E CONFIGURAÇÕES
    // ==========================================
    const State = {
        exportHeight: 1920,
        isDragging: false,
        activeImage: null,
        targetZone: null,
        startX: 0, startY: 0, startTx: 0, startTy: 0
    };

    // ==========================================
    // 2. INJEÇÃO DINÂMICA DE DEPENDÊNCIAS
    // ==========================================
    function setupEnvironment() {
        // Cria o input de arquivo oculto se não existir
        if (!document.getElementById('cm-hidden-input')) {
            const fileInput = document.createElement('input');
            fileInput.type = 'file';
            fileInput.id = 'cm-hidden-input';
            fileInput.accept = 'image/*';
            fileInput.style.display = 'none';
            document.body.appendChild(fileInput);

            fileInput.addEventListener('change', handleImageUpload);
        }

        // Cria o container de exportação oculto se não existir
        if (!document.getElementById('cm-export-container')) {
            const exportContainer = document.createElement('div');
            exportContainer.id = 'cm-export-container';
            exportContainer.style.cssText = 'position: fixed; top: 0; left: -9999px; display: none;';
            document.body.appendChild(exportContainer);
        }
    }

    // ==========================================
    // 3. LÓGICA DE UPLOAD
    // ==========================================
    function handleImageUpload(e) {
        if (!this.files || this.files.length === 0 || !State.targetZone) return;
        
        const file = this.files[0];
        if (!file.type.startsWith('image/')) return;

        const imgURL = URL.createObjectURL(file);
        const oldImg = State.targetZone.querySelector('.draggable-img');
        if (oldImg) { URL.revokeObjectURL(oldImg.src); oldImg.remove(); }

        const img = document.createElement('img');
        img.src = imgURL;
        img.classList.add('draggable-img');
        
        img.onload = function() {
            const cw = 1080, ch = State.exportHeight;
            const iw = img.naturalWidth, ih = img.naturalHeight;
            img.style.width = iw + 'px';
            img.style.height = ih + 'px';

            const coverScale = Math.max(cw / iw, ch / ih);
            img.dataset.baseScale = coverScale;
            img.dataset.scale = coverScale;
            img.dataset.tx = 0;
            img.dataset.ty = 0;
            
            updateImgTransform(img);
            
            // Atualiza slider se existir no painel do card correspondente
            const wrapper = State.targetZone.closest('.storie-wrapper');
            if(wrapper) {
                const slider = wrapper.querySelector('.zoom-slider');
                if (slider) slider.value = 1;
            }
        };

        State.targetZone.appendChild(img);
        State.targetZone.classList.add('has-image');
        
        // Remove ícone de placeholder se existir
        const promptInfo = State.targetZone.querySelector('.upload-prompt');
        if(promptInfo) promptInfo.style.display = 'none';

        this.value = ''; // Reseta o input
    }

    // ==========================================
    // 4. LÓGICA DE PAN (Arrastar) E ZOOM
    // ==========================================
    function updateImgTransform(img) {
        const tx = parseFloat(img.dataset.tx) || 0;
        const ty = parseFloat(img.dataset.ty) || 0;
        const scale = parseFloat(img.dataset.scale) || 1;
        const iw = parseFloat(img.style.width) || 0;
        const ih = parseFloat(img.style.height) || 0;
        img.style.transform = `translate(${tx - (iw / 2)}px, ${ty - (ih / 2)}px) scale(${scale})`;
    }

    function doPan(e) {
        if (!State.isDragging || !State.activeImage) return;
        const touch = e.touches ? e.touches[0] : e;
        const dx = touch.clientX - State.startX;
        const dy = touch.clientY - State.startY;

        const wrapper = State.activeImage.closest('.storie-wrapper');
        const previewScale = wrapper.clientWidth / 1080;

        State.activeImage.dataset.tx = State.startTx + (dx / previewScale);
        State.activeImage.dataset.ty = State.startTy + (dy / previewScale);
        updateImgTransform(State.activeImage);
    }

    function endPan() {
        State.isDragging = false;
        State.activeImage = null;
    }

    // ==========================================
    // 5. DELEGAÇÃO DE EVENTOS GLOBAIS (O "Cérebro")
    // ==========================================
    function setupEventListeners() {
        // Eventos de Mouse/Touch Globais para Pan
        window.addEventListener('mousemove', doPan);
        window.addEventListener('touchmove', doPan, { passive: false });
        window.addEventListener('mouseup', endPan);
        window.addEventListener('touchend', endPan);
        window.addEventListener('resize', resizeCards);

        // Delegação Principal de Cliques
        document.addEventListener('click', function(e) {
            
            // 5.1 Click no Input de Formato
            if (e.target.id === 'format-select') {
                const format = e.target.value;
                State.exportHeight = (format === 'story') ? 1920 : 1350;
                document.documentElement.style.setProperty('--card-height', State.exportHeight + 'px');
                document.documentElement.style.setProperty('--card-aspect', (format === 'story') ? '9 / 16' : '4 / 5');
                setTimeout(resizeCards, 50);
                return;
            }

            // Define o wrapper atual (contexto) baseado onde o usuário clicou
            const wrapper = e.target.closest('.storie-wrapper');
            if (!wrapper) return; // Se não clicou dentro de um card/painel, ignora.

            const card = wrapper.querySelector('.storie-card');
            const uiLayer = card.querySelector('.ui-layer');

            // 5.2 Botão: Upload/Trocar Imagem
            if (e.target.closest('.action-upload') || e.target.closest('.upload-zone')) {
                // Se clicou direto na zona mas ela já tem imagem, não faz nada (deixa pro pan)
                if (e.target.closest('.upload-zone') && e.target.closest('.upload-zone').classList.contains('has-image') && !e.target.closest('.action-upload')) {
                    return;
                }
                State.targetZone = card.querySelector('.upload-zone');
                document.getElementById('cm-hidden-input').click();
            }

            // 5.3 Botão: Alinhamento Vertical
            if (e.target.closest('.action-align-v')) {
                if (uiLayer.classList.contains('justify-end')) uiLayer.classList.replace('justify-end', 'justify-center');
                else if (uiLayer.classList.contains('justify-center')) uiLayer.classList.replace('justify-center', 'justify-start');
                else uiLayer.classList.replace('justify-start', 'justify-end');
            }

            // 5.4 Botão: Alinhamento Horizontal
            if (e.target.closest('.action-align-h')) {
                const textWrap = uiLayer.querySelector('[class^="text-wrapper-"]');
                const title = uiLayer.querySelector('.storie-title');
                const texts = uiLayer.querySelectorAll('.storie-text');

                if (uiLayer.classList.contains('align-start')) {
                    uiLayer.classList.replace('align-start', 'align-center');
                    if(textWrap) textWrap.className = textWrap.className.replace('left', 'center');
                    if(title) { title.classList.remove('text-left'); title.classList.add('text-center'); }
                    texts.forEach(t => { t.classList.remove('text-left'); t.classList.add('text-center'); });
                } else if (uiLayer.classList.contains('align-center')) {
                    uiLayer.classList.replace('align-center', 'align-end');
                    if(textWrap) textWrap.className = textWrap.className.replace('center', 'right');
                    if(title) { title.classList.remove('text-center'); title.classList.add('text-right'); }
                    texts.forEach(t => { t.classList.remove('text-center'); t.classList.add('text-right'); });
                } else {
                    uiLayer.classList.replace('align-end', 'align-start');
                    if(textWrap) textWrap.className = textWrap.className.replace('right', 'left');
                    if(title) { title.classList.remove('text-right'); title.classList.add('text-left'); }
                    texts.forEach(t => { t.classList.remove('text-right'); t.classList.add('text-left'); });
                }
            }

            // 5.5 Botão: Exportar Individual
            if (e.target.closest('.action-export')) {
                const btn = e.target.closest('.action-export');
                exportSingle(card, btn);
            }
        });

        // 5.6 Iniciar Pan (Mousedown/Touchstart)
        document.addEventListener('mousedown', initPan);
        document.addEventListener('touchstart', initPan, { passive: false });

        function initPan(e) {
            const zone = e.target.closest('.upload-zone');
            if (!zone || !zone.classList.contains('has-image')) return;
            // Se clicou em um botão de controle que por acaso está por cima, ignora
            if (e.target.closest('.editor-panel') || e.target.tagName === 'INPUT') return;

            State.isDragging = true;
            State.activeImage = zone.querySelector('.draggable-img');
            const touch = e.touches ? e.touches[0] : e;
            State.startX = touch.clientX;
            State.startY = touch.clientY;
            State.startTx = parseFloat(State.activeImage.dataset.tx) || 0;
            State.startTy = parseFloat(State.activeImage.dataset.ty) || 0;
            if (e.cancelable) e.preventDefault();
        }

        // 5.7 Input do Slider de Zoom
        document.addEventListener('input', function(e) {
            if (e.target.classList.contains('zoom-slider')) {
                const wrapper = e.target.closest('.storie-wrapper');
                const img = wrapper.querySelector('.draggable-img');
                if (img) {
                    const baseScale = parseFloat(img.dataset.baseScale);
                    img.dataset.scale = baseScale * parseFloat(e.target.value);
                    updateImgTransform(img);
                }
            }
        });

        // 5.8 Zoom via Scroll do Mouse
        document.addEventListener('wheel', function(e) {
            const zone = e.target.closest('.upload-zone');
            if (!zone || !zone.classList.contains('has-image')) return;
            
            e.preventDefault();
            const img = zone.querySelector('.draggable-img');
            if (!img) return;

            const zoomSensitivity = 0.002;
            const delta = -e.deltaY * zoomSensitivity;
            let currentScale = parseFloat(img.dataset.scale);
            const baseScale = parseFloat(img.dataset.baseScale);
            let newScale = Math.max(baseScale, Math.min(currentScale + (baseScale * delta), baseScale * 4));

            img.dataset.scale = newScale;
            updateImgTransform(img);

            // Tenta atualizar o slider visualmente
            const wrapper = zone.closest('.storie-wrapper');
            const slider = wrapper.querySelector('.zoom-slider');
            if (slider) slider.value = newScale / baseScale;
        }, { passive: false });
    }

    // ==========================================
    // 6. LÓGICA DE EXPORTAÇÃO (Com Promises/Delay)
    // ==========================================
    async function exportSingle(cardOriginal, btnElement) {
        if(btnElement) btnElement.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        
        try {
            const dataUrl = await renderCard(cardOriginal);
            downloadImage(dataUrl, cardOriginal);
        } catch (error) {
            console.error('Erro na exportação:', error);
            alert('Erro ao exportar a imagem. Verifique o console.');
        } finally {
            if(btnElement) btnElement.innerHTML = '<i class="fa-solid fa-download"></i>';
        }
    }

    // Exportação Global - Acessível globalmente para o botão "Baixar Todos"
    window.exportarImagens = async function() {
        const btn = document.getElementById('download-btn');
        const cards = document.querySelectorAll('.storie-card');
        if(!btn || cards.length === 0) return;

        const textoOriginal = btn.innerHTML;
        btn.disabled = true;

        for (let i = 0; i < cards.length; i++) {
            try {
                btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Exportando (${i + 1}/${cards.length})...`;
                const dataUrl = await renderCard(cards[i]);
                downloadImage(dataUrl, cards[i], `_Lote_0${i + 1}`);
                
                // Delay inteligente para não travar o navegador
                await new Promise(r => setTimeout(r, 600)); 
            } catch (error) {
                console.error("Erro ao gerar card " + (i + 1), error);
            }
        }

        btn.innerHTML = textoOriginal;
        btn.disabled = false;
    };

    async function renderCard(cardOriginal) {
        const exportContainer = document.getElementById('cm-export-container');
        
        // Configura container
        exportContainer.style.width = '1080px';
        exportContainer.style.height = State.exportHeight + 'px';
        exportContainer.style.display = 'block';

        // Clona e limpa
        const clone = cardOriginal.cloneNode(true);
        // Como a UI agora está FORA do card, não precisamos mais apagar botões internos!
        // Apenas ajustamos o estilo para garantir que fique 100% no tamanho de exportação
        clone.style.transform = 'none';
        clone.style.width = '1080px';
        clone.style.height = State.exportHeight + 'px';
        clone.style.position = 'relative';

        exportContainer.innerHTML = '';
        exportContainer.appendChild(clone);

        await document.fonts.ready;
        await new Promise(resolve => setTimeout(resolve, 300)); // Pequeno tempo para renderização do DOM

        const dataUrl = await htmlToImage.toPng(clone, {
            pixelRatio: 1,
            width: 1080,
            height: State.exportHeight,
            backgroundColor: getComputedStyle(cardOriginal).backgroundColor || '#000000',
            style: { transform: 'none' }
        });

        exportContainer.innerHTML = '';
        exportContainer.style.display = 'none';
        return dataUrl;
    }

    function downloadImage(dataUrl, cardElement, suffix = '') {
        const titleEl = cardElement.querySelector('.storie-title');
        let titleText = titleEl ? titleEl.innerText.replace(/[^a-zA-Z0-9]/g, '_').substring(0, 15) : 'Card';
        const formatName = State.exportHeight === 1920 ? 'Story' : 'Feed';
        
        const link = document.createElement('a');
        link.download = `ComMarilia_${titleText}_${formatName}${suffix}.png`;
        link.href = dataUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }

    // ==========================================
    // 7. RESPONSIVIDADE VISUAL NO EDITOR
    // ==========================================
    function resizeCards() {
        const wrappers = document.querySelectorAll('.storie-wrapper');
        wrappers.forEach(wrapper => {
            const card = wrapper.querySelector('.storie-card');
            // Calcula a escala baseada na largura da tela vs tamanho do card (1080)
            const availableWidth = wrapper.clientWidth - 20; // 20px de margem de segurança
            const scale = Math.min(1, availableWidth / 1080);
            
            // Aplica a escala usando transform origin top left para não bugar o fluxo da página
            card.style.transformOrigin = 'top center';
            card.style.transform = `scale(${scale})`;
            
            // Ajusta a altura do wrapper para acompanhar o card escalonado e o painel
            wrapper.style.height = `${(State.exportHeight * scale) + 80}px`; 
        });
    }

    // INICIALIZAÇÃO
    window.addEventListener('DOMContentLoaded', () => {
        setupEnvironment();
        setupEventListeners();
        resizeCards();
        setTimeout(resizeCards, 500); // Check de segurança após carregamento de fontes
    });

})();
