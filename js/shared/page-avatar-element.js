class PageAvatar extends HTMLElement {
    constructor() {
        super()
        this.attachShadow({ mode: 'open' })
    }

    render() {
        this.shadowRoot.innerHTML = `
          <style>
            img {
              width: 40px;
              height: 40px;
              border-radius: 9999px;
            }
          </style>

          <img 
            src="https://unavatar.io/github/miguro-dev" 
            alt="Avatar" 
            class="avatar"  
          />
        `
    }

    connectedCallback() {
        this.render()
    }
}

customElements.define('page-avatar', PageAvatar)