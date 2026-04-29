document.addEventListener('DOMContentLoaded', () => {
    // Load saved keys
    chrome.storage.sync.get(['geminiKey', 'activeModel'], (items) => {
        if (items.geminiKey) document.getElementById('geminiKey').value = items.geminiKey;
        if (items.activeModel) document.getElementById('activeModel').value = items.activeModel;
    });

    // Save keys
    document.getElementById('save').addEventListener('click', () => {
        const geminiKey = document.getElementById('geminiKey').value;
        const activeModel = document.getElementById('activeModel').value;

        chrome.storage.sync.set({
            geminiKey: geminiKey,
            activeModel: activeModel
        }, () => {
            const status = document.getElementById('status');
            status.textContent = '设置已保存！';
            status.className = 'status';
            setTimeout(() => {
                status.textContent = '';
            }, 2000);
        });
    });
});
