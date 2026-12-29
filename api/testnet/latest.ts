import { hosted } from '../../src/server/hosted.js'

export default {
  async fetch(request: Request) {
    return hosted(request)
  },
}
