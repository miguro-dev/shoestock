class PageAvatar extends HTMLElement {
    constructor() {
        super()
        this.attachShadow({ mode: 'open' })
    }

    createUrl(service, username) {
      return `https://unavatar.io/${service}/${username}`
    }

    render() {
      const username = this.getAttribute('username') ?? 'miguro-dev'
      const service = this.getAttribute('service') ?? 'github'
      const size = this.getAttribute('size') ?? '40'

      const url = this.createUrl(service, username)

      console.log(url)

      this.shadowRoot.innerHTML = `
        <style>
          img {
            width: ${size}px;
            height: ${size}px;
            border-radius: 9999px;
          }
        </style>

        <img 
          src="${url}" 
          alt="Avatar de ${username}" 
          class="avatar"  
        />
      `
    }

    connectedCallback() {
        this.render()
    }
}

customElements.define('page-avatar', PageAvatar)